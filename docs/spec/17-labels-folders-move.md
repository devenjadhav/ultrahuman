# 17 — Labels, Folders & Move (LabelSwitcher · Folder tabs · ThreadLabel chips · Label/Move palettes · Done/Trash/Spam/Star semantics)

Source build: Superhuman web `38dcdc18d91b0a52a609` (2026-11-20). Line refs are into `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS), `web_style.page.css` (CSS), `web_38dcdc18d91b0a52a609.background.js` (BG), `web_38dcdc18d91b0a52a609.sqlite_worker.js` (SQL). Everything below is confirmed in source unless marked **(unconfirmed)**.

---

## 1. Purpose & scope

This subsystem covers every way a thread's *label set* is displayed or changed:

| Area | Components / classes | Where |
|---|---|---|
| Label navigation drawer | `LabelSwitcher`, `LabelSwitcherController`, `LabelSwitcherHighlight`, `Key-labelSwitcher` | JS 387197–388230, CSS 185348–186540 |
| Folder tabs in the thread-list header | `Folder` (`Folder-container`, `Folder-name`, `Folder-count`, `Folder-bullet`, `Folder-settings`, `Folder-auto-label-icon`) | JS 358891–358960, 363100–363300; CSS 155725–156060 |
| Label chips on rows / thread header | `ThreadLabel` (`UW` component), `ThreadLabel-clickable/-removable/-remove-icon/-sharing/-icon-share`, `ThreadPane-header-labels` | JS 324365–324430, 325150–325290, 356310–356470; CSS 118060–118480, 8338+, 128591–128620, 152830–152870 |
| Label palette (`l`), Move palette (`v`), Move to Important/Other, Mark Spam palette | `LabelCommand` (Yw), `MoveCommand` (YC), `MoveToImportantOrOther`, `Spam`, `CreateLabel`, `CreateFolder` | JS 350265–350990, 352212–352760 |
| Thread actions that mutate labels | `AddLabelAction`, `RemoveLabelAction`, `RemoveThreadFromListAction`, `RemoveAllLabelsAction`, `MoveAction`, `MoveToImportantOrOtherAction`, `ToggleMarkDoneAction`, `ToggleTrashAction`, `ReportSpamAction`, `ToggleStarredAction` | JS 277850–278850, 287664–287830, 315616–315800, 344300–344420, 345239–345340, 350265–350580 |
| Label model & sync | `LabelStore` (page), `LabelBackground` (BG), `LabelInternal` (SQL), list-id derivation `ListRouter.getListIdsForThread` | JS 267600–268000, 243970–244050; BG 81480–81700; SQL 64137–64160 |
| Context menu + shortcuts pane entries | `ThreadListContextMenu-*`, shortcuts "labels" section | JS 356740–356900, 357395–357470, 389290–389310 |

Out of scope (own specs): Split Inbox tabs, Auto Labels settings dialogs, Snooze/Reminders, Command palette chrome (`G2`), thread list rows.

---

## 2. Component / DOM tree

### 2.1 LabelSwitcher (drawer)

```
div#sh-label-switcher-wrapper.{LabelSwitcher-visible | LabelSwitcher-exiting | LabelSwitcher-skip-exit-animation |
                               LabelSwitcher-skip-entrance-animation | LabelSwitcher-on-top | LabelSwitcher-pinned |
                               LabelSwitcher-auto-labels-enabled}
├─ div.LabelSwitcher-layer                       (only when NOT pinned; full-viewport click-catcher, onClick=close)
└─ <FocusRegion region=LABEL_SWITCHER> div.LabelSwitcher.{AutoLabelsEnabled}.{isMousing}.{isScrolled}
   ├─ div.LabelSwitcher-account-container
   │  ├─ div.LabelSwitcherHighlight (index 0 highlight, own instance)
   │  ├─ div.LabelSwitcher-account-switcher#label-switcher-item-0
   │  │  └─ div.LabelSwitcher-item-label
   │  │     ├─ span.user-account-icon.border-{accountColor} [style=background-image:url(avatar)]   OR
   │  │     │  div.placeholder-icon-wrapper > <ProfileIconWithInitial width=32 fontSize=18 fontOffsetY=.35em initial=first letter uppercased>
   │  │     ├─ span.user-account-email[title=email] {email}
   │  │     └─ div.LabelSwitcher-disclosure > <MigratedIcon rightCaret size=small a11y="Switch account">   (hidden for demo account)
   │  └─ div.LabelSwitcher-account-gradient
   └─ <SimpleBar className=LabelSwitcher-scroll onScroll>
      ├─ div.LabelSwitcherHighlight (main highlight; getNodeForIndex -> #label-switcher-item-{i})
      ├─ SYSTEM ITEMS  div.LabelSwitcher-item#label-switcher-item-{i}
      │     ├─ div.LabelSwitcher-shortcut > <HoverTrigger> div > <Key labelSwitcher label="G"/> <Key labelSwitcher label="then"/> <Key labelSwitcher label="I"/>   (every chip gets `labelSwitcher:true`; the `then` chip additionally gets `.Key-sequence-divider`, JS 205163, 387570)
      │     ├─ (count) <TransitionGroup className=LabelSwitcher-count> <CSSTransition classNames=LabelSwitcher-count-fade>
      │     │        span.LabelSwitcher-count-label {"12" | "999+"}
      │     └─ div.LabelSwitcher-item-label {name}   — for Inbox w/o unified inbox:
      │            "Inbox" <span.LabelSwitcher-important-reminder>"Important "<span.LabelSwitcher-separator-dot>" • "</span>" Other"</span>
      ├─ (Microsoft only) OUTLOOK FOLDERS  div.LabelSwitcher-folder[.LabelSwitcher-nested] …  + "Show more/Show less" row
      │     div.LabelSwitcher-folder > div.LabelSwitcher-item-label.LabelSwitcher-show-more-button > div{text} + div.show-more-icon[.down-icon] > <MigratedIcon chevron size=small>
      ├─ div.LabelSwitcher-divider-container > hr.LabelSwitcher-divider          (if outlook folders present)
      ├─ div.LabelSwitcher-divider-container > hr.LabelSwitcher-divider          (if auto labels or user labels present)
      ├─ div.LabelSwitcher-auto-labels
      │     ├─ div.LabelSwitcher-auto-labels-header[.canUseAutoLabels]#label-switcher-item-{i}
      │     │     ├─ h1.LabelSwitcher-auto-labels-header-text "Auto Labels"
      │     │     └─ <MigratedIcon aiLabelsSparkle className=LabelSwitcher-auto-labels-icon 12x12>
      │     ├─ div.LabelSwitcher-item.LabelSwitcher-auto-label-item#label-switcher-item-{i} > div.LabelSwitcher-item-label {autoLabel.name}  (×N, max 100)
      │     └─ div.LabelSwitcher-item.LabelSwitcher-auto-label-item > div.LabelSwitcher-item-label.LabelSwitcher-load-more-text "Load More"
      └─ USER LABELS
            ├─ div.LabelSwitcher-header > div.LabelSwitcher-item-label {parent}        (for "Parent/Child" names, once per parent)
            ├─ div.LabelSwitcher-folder[.LabelSwitcher-nested]#label-switcher-item-{i} > div.LabelSwitcher-item-label {name or child part}
            └─ div.LabelSwitcher-folder > div.LabelSwitcher-item-label.LabelSwitcher-load-more-text "Load More"
```

### 2.2 Folder (thread-list header tab)

```
div.Folder-container.{hasBullet}.{Folder--hidden}[.className]
├─ [HoverTrigger.Folder (when tooltip)] div.Folder-name.{Folder (when no tooltip)}.{isSelected}.{isEmojiOnlyFolderName}.{Split-inbox-{type}}[tabIndex]
│  ├─ div.Folder-name-label {name}
│  ├─ div.Folder-count.{Folder-count-double-digit|Folder-count-triple-digit}.{Folder-count-incomplete} {n}[<span.Folder-count-plus>+</span>]
│  ├─ div.Folder-bullet "•"                              (prop bullet)
│  └─ div.Folder-auto-label-icon > <MigratedIcon aiLabelsSparkle 12x12>   (prop isAutoLabel)
└─ div.Folder-settings > <MigratedIcon settings size=small a11y="Auto Label Settings">   (prop onSettingsClick)
```

### 2.3 ThreadLabel chip (`UW`)

```
span.ThreadLabel-clickable.{ThreadLabel-removable}  (onClick; stopPropagation default true)
└─ div.ThreadLabel.background-{bg}.text-{fg}.{ThreadLabel--disabled}[title=name][style=backgroundColor (legacy themes only)]
   ├─ {display name, rendered lowercase by CSS}
   └─ span.ThreadLabel-remove-icon > Icons.close()      (only when onRemove given)

Sharing pseudo-label (label.id === "THREAD_SHARING"):
span.ThreadLabel-sharing > <HoverTrigger tooltip "Shared conversation" top-middle/bottom-middle>
└─ div.ThreadLabel.ThreadLabel-icon-share > <MigratedIcon share size=small a11y="Shared conversation">

External-participants pseudo-chip (thread pane header only):
div.ThreadLabel.background-external.text-external "external"  (tooltip "Conversation has external participants.", offset "4px 0")
```

Containers: thread row `div.ThreadListItem-subject-snippet` renders chips *before* `.ThreadListItem-subject`; thread pane header renders `div.ThreadPane-header-labels` after the subject (preceded by `<wbr>` when any chip exists).

### 2.4 Palettes (reuse generic Command palette `G2`; see spec 09)

| Palette | Opened by | Prompt | Icon |
|---|---|---|---|
| `LabelCommand` (`ZvD.Label`) | key `l`, command "Label", context menu "Label", compose-form `l` | `Add or Remove label` (when selected threads share ≥1 label) / `Add label` | `T4` label icon |
| `MoveCommand` (`ZvD.Move`) | key `v`, command "Move" | `Move to …` | `GU` move icon |
| `MoveToImportantOrOther` | Move palette item on Important/Other for single thread; commands "Move to Important"/"Move to Other" | `Move to Important` / `Move to Other` (hideInput) | `GU` |
| `Spam` (`ZvD.MarkSpam`) | `!` on single Gmail thread with actionable sender; command "Mark Spam" | `Mark Spam` (hideInput) | `GV` |

Palette suggestion rows: `.Command-item` > title `.Command-item-title`, optional `.Command-item-description`, right meta `.Command-item-meta-right` containing `.Command-item-tick` (when `inUse`) and/or `<Key>` chips from `keyCode`. Footer row (`Create label “…”`) is `.Command-footer > .Command-break + .Command-item`.

---

## 3. Visual spec

Fonts: all text below uses `"Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"`; in Origin themes (`.Theme-light`/`.Theme-dark` not `.Theme-legacy-origin`) `SuperMailSans` is prepended. `-webkit-font-smoothing: antialiased`. At `max-resolution: 1dppx` every 10/12px size becomes `calc(size + 1px)` with `letter-spacing: .005em`.

Theme columns: **Light** = `.Theme-light` (Origin snow), **Dark** = `.Theme-dark` (Origin carbon). Legacy `.Theme-snow:not(.Theme-light)` / `.Theme-carbon:not(.Theme-dark)` values given in parentheses only when they differ in a useful way.

### 3.1 LabelSwitcher panel

| Selector | Property | Value |
|---|---|---|
| `.LabelSwitcher` | position / z | `position: fixed; top: 0; left: 40px; bottom: 0; z-index: 2; user-select: none` |
| | size | `min-width: 300px; width: 30vw; max-width: 416px` |
| | hidden state | `transform: translateX(-100%); opacity: 0` |
| | transition | `transform 200ms ease, opacity 200ms ease, min-width 200ms ease, width 200ms ease, clip-path 200ms ease` |
| | clip | `clip-path: inset(0 -30px -30px -30px)` |
| | background Light / Dark | `var(--origin-color-background-elevated-subdued)` (legacy snow `#fff`, carbon `#18191a`) |
| | shadow | `var(--origin-elevation-base-high)` (legacy snow `0 0 30px 0 rgba(0,0,0,.1), 0 0 .5px 0 rgba(0,0,0,.05)`; carbon `0 0 30px 0 #000`) |
| `.isDesktop .LabelSwitcher` | top | `var(--native-tabbar-height)`; `.isDesktop body.isAiDisclaimerBannerVisible .LabelSwitcher` → `calc(var(--native-tabbar-height) + 32px)` |
| `body.isAiDisclaimerBannerVisible .LabelSwitcher` (web) | top | `32px` |
| `@media print .LabelSwitcher` | | `display: none !important` |
| `body:has(.isStatusBarVisible) .LabelSwitcher` | bottom | `32px` |
| `.LabelSwitcher-visible .LabelSwitcher` | | `transform: translateX(0); opacity: 1` |
| `.LabelSwitcher-pinned .LabelSwitcher`, `.Left-Pane-visible .LabelSwitcher` | width | `min-width/width: clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480)` |
| `.LabelSwitcher-pinned .LabelSwitcher` | | `position: absolute; top/bottom/left: 0; width: 100%; box-shadow: none; clip-path: inset(0)` |
| `.MainContainer:not(.isInboxZero) .LabelSwitcher-pinned .LabelSwitcher` | | `border-right: 1px solid var(--origin-color-border-base-default); background: var(--origin-color-background-base-default)` (legacy `#fff` / `#27292d`) |
| `.LabelSwitcher-pinned.LabelSwitcher-on-top .LabelSwitcher` | | `z-index: 5` |
| `.LabelSwitcher-pinned:not(.LabelSwitcher-on-top) .LabelSwitcher` | | `transform: translateX(calc(-2 * clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480))); pointer-events: none` |
| `.LabelSwitcher-pinned.LabelSwitcher-exiting:not(.LabelSwitcher-on-top) .LabelSwitcher` | | `transform: translateX(-100%); clip-path: inset(0 0 0 100%)` |
| `.LabelSwitcher-pinned.LabelSwitcher-skip-{entrance,exit}-animation .LabelSwitcher` | | `transition: none` |
| `.LeftPane-stacked-panels .LabelSwitcher-pinned:not(.LabelSwitcher-on-top) .LabelSwitcher` | | `transition: none` |
| `.MainContainer.isInboxZero .LabelSwitcher-pinned .LabelSwitcher` | | `backdrop-filter: none` |
| `.LabelSwitcher .isInboxZero.Left-Pane-visible` | | `background: rgba(0,0,0,.01)` (odd descendant rule, effectively dead) |
| `.LeftPane-on-top .LabelSwitcher` | | `pointer-events: none; visibility: hidden` |
| `.LabelSwitcher-layer` | | `position: absolute; height: 100%; width: 100vw; left: 0; top: -100vh; z-index: 2; cursor: pointer; background: transparent`; visible → `top: 0` |
| `.LabelSwitcher-scroll` | | `position: absolute; top: 76px; bottom: 0; left: 0; right: 0; z-index: 2`; `.LabelSwitcher-auto-labels-enabled` → `top: 78px` |
| `.LabelSwitcher-account-container` | | `position: absolute; top/left/right: 0; padding-top: 20px; z-index: 3` |
| `.LabelSwitcher-account-gradient` | | `margin-top: 8px; height: 8px; margin-bottom: -8px; position: relative; z-index: 1; opacity: 0; pointer-events: none; transition: opacity .6s cubic-bezier(0.165,0.84,0.44,1)`; bg `linear-gradient(0deg, transparent, rgba(0,0,0,.05))` (carbon `.15`); shadow `0 -1px 0 0 rgba(0,0,0,.05)` (carbon `0 -1px 0 0 rgba(0,0,0,.04), 0 -0.5px 0 0 hsla(0,0%,100%,.05)`); `.LabelSwitcher.isScrolled` → `opacity: 1` |

Inbox-Zero overlay variant (`.isInboxZero .LabelSwitcher`): background `color-mix(#000, transparent 70%)` (legacy `rgba(0,0,0,.3)`), `backdrop-filter: blur(35px)`; item labels `var(--origin-color-text-light-default)` (legacy `hsla(0,0%,100%,.9)`); divider `1px solid hsla(0,0%,100%,.09)`; highlight `color-mix(#000, transparent 92%)` (legacy `rgba(0,0,0,.08)`); disclosure stroke / important-reminder / separator-dot / count → `var(--origin-color-text-light-subdued)` (legacy `.4` / `.55` / `.55` / `.4` white); `.LabelSwitcher-shortcut .Key-labelSwitcher` bg `color-mix(#000, transparent 85%)` (legacy `hsla(0,0%,100%,.15)`); `.LabelSwitcher-shortcut .Key-inner` color `var(--origin-color-text-light-default)` (legacy `hsla(0,0%,100%,.9)`); the `then` chip `.Key-sequence-divider` → `background: transparent`, its `.Key-inner` `var(--origin-color-text-light-subdued)` (legacy `hsla(0,0%,100%,.4)`); auto-labels header text `-webkit-text-fill-color: hsla(0,0%,100%,.9)` (all themes) and `.LabelSwitcher-auto-labels-icon path` fill `var(--origin-color-text-light-default)` (legacy `hsla(0,0%,100%,.9)`). Pinned+inbox-zero → `backdrop-filter: none`.

### 3.2 LabelSwitcher rows

| Selector | Property | Value |
|---|---|---|
| `.LabelSwitcher-item, .LabelSwitcher-header, .LabelSwitcher-folder, .LabelSwitcher-account-switcher` | | `height: 48px; padding-top: 16px; padding-left: 3.5rem; padding-right: 2rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer` |
| pinned / `.Left-Pane-visible` variants | | `padding-left: 20px; padding-right: 24px` |
| `.LabelSwitcher.AutoLabelsEnabled .LabelSwitcher-{item,header,folder}` | | `height: 36px; padding-top: 10px`; nested folder `padding-left: 5rem` |
| `.LabelSwitcher-folder.LabelSwitcher-nested` | | `margin-top: -4px; padding-top: 12px; padding-bottom: 12px; padding-left: calc(3.5rem*1.75); white-space: normal; height: unset`; following non-nested sibling `margin-top: 4px`; its label `width: 100%; overflow-wrap: break-word; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`; inbox-zero `hsla(0,0%,100%,.6)`) |
| `.LabelSwitcher-item-label` | type | `font-size: 12px; font-weight: bold; line-height: 16px; position: relative; top: 1px; display: inline-block` |
| | color Light/Dark | `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.75)` / `hsla(0,0%,100%,.75)`) |
| | reveal | `visibility: hidden; transition: visibility 0s 200ms`; `.LabelSwitcher-visible` → `visibility: visible; transition-delay: 0ms` |
| `.LabelSwitcher-item-label.LabelSwitcher-load-more-text` | color | `var(--origin-color-vbar-anchor-default)` (legacy `#54acdc` both) |
| `.LabelSwitcher-item-label.LabelSwitcher-show-more-button` | | `display: flex; column-gap: 4px; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`); `.show-more-icon` flex column centered; `.down-icon` `top: -1px` (legacy unset); chevron stroke `var(--origin-color-button-tertiary-content-default)` (legacy `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`) |
| `.LabelSwitcher-important-reminder` | | `font-size: 12px; font-weight: lighter; letter-spacing: .017em; line-height: 16px; margin-left: 12px; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`) |
| `.LabelSwitcher-separator-dot` | | `margin: 0 1px; color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.25)` / `hsla(0,0%,100%,.25)`) |
| `.LabelSwitcher-count` | | `float: right; font-size: 12px; font-weight: bold; line-height: 16px; position: relative; top: 1px; color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.45)`); `transform: translateX(75px); transition: transform 100ms` |
| `.LabelSwitcher-count .LabelSwitcher-count-label` | | `position: absolute; right: 0` |
| `.isMousing .LabelSwitcher-item:hover .LabelSwitcher-count` | | `transform: translateX(-8px)` (slides left to make room for the key chips) |
| `.LabelSwitcher-count-fade-enter` → `-enter-active` | | `opacity: .01` → `1; transition: opacity 200ms`; exit `1` → `.01; 200ms` (JS CSSTransition timeout 100/100) |
| `.LabelSwitcher-shortcut` | | `float: right; opacity: 0; transition: none`; `.isMousing .LabelSwitcher-item:hover` → `opacity: 1; transition: opacity 100ms` |
| `.LabelSwitcher-disclosure` | | `display: flex; align-items: center` (legacy: `display: block; width: 6px; height: 11px; margin-top: -0.5px`); caret stroke `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`) |
| `.LabelSwitcher-divider-container` | | `padding-left: 3.5rem; padding-right: 2rem; padding-bottom: 12px` (pinned 20/24px) |
| `.LabelSwitcher-divider` | | `padding-top: 11px; border: 0; border-bottom: 1px solid #ededed` (carbon `#5f6165`) |
| `.LabelSwitcher-account-switcher` | | `position: relative; display: flex; align-items: center; padding-top: 0`; its label `display: flex; align-items: center; width: 100%; top: 0` |
| `.placeholder-icon-wrapper` | | `margin-right: 14px; flex: 0 1 auto; height: 32px`; initial text fill `#fff` (legacy carbon `#27292d`) |
| `.user-account-icon` | | `width/height: 32px; border: 3px solid; border-radius: 50%; margin-right: 14px; background-size: cover; background-position: center; flex: 0 0 auto` |
| `.user-account-icon.border-{color}` legacy → Origin | | thistle `#c4bbd3`→`#714cb6`; orchid `#e4cde0`→`#733192`; bubblegum `#efcbe9`→`#8d3d62`; sea `#b2cae5`→`#1141a8`; water `#aed8ea`→`#1173a8`; shell `#cfdfe1`→`#146a80`; woods `#aec8cb`→`#148072`; grass `#b4e3cc`→`#148018`; leaf `#d1d6b7`→`#468014`; wine `#d8baba`→`#c25000`; blush `#edbcb5`→`#d95972`; honey `#f5d2aa`→`#db8000` |
| `.user-account-email` | | `flex: 2 auto; overflow: hidden; text-overflow: ellipsis; margin-right: 4px` |
| `.LabelSwitcher-auto-labels-header` | | `display: flex; gap: 4px; padding-top: 12px; padding-bottom: 8px; position: relative`; `.canUseAutoLabels` → `cursor: pointer` |
| `.LabelSwitcher-auto-labels-header-text` | | `font-size: 12px; font-weight: 600; line-height: 16px; padding-left: 3.5rem` (pinned `20px`); gradient text `background: linear-gradient(303.01deg, #a87de8 -22.04%, #5cc3fa 108.91%); background-clip: text; -webkit-text-fill-color: transparent` |
| `.LabelSwitcher-auto-labels .LabelSwitcher-auto-label-item` | | `padding-left: 5rem` (pinned `30px`) |

### 3.3 LabelSwitcherHighlight (selection bar)

| Property | Value |
|---|---|
| box | `position: absolute; top: 0; width: calc(100% - 12px); height: 4px; margin: 0 6px; border-radius: 2px; transform-origin: top left; pointer-events: none; opacity: 1` (JS scales/translates it to the row via `transform`) |
| background Light/Dark | `var(--origin-color-background-brand-subdued)` (legacy `hsl(220,45%,97%)` / `#464b53`) |
| transition | `transform 256ms cubic-bezier(0.19,1,0.22,1), opacity 512ms cubic-bezier(0.19,1,0.22,1)`; `.isNotAnimating` → none; `.isHidden` → `opacity: 0` |
| `::before` focus bar | `position: absolute; height: 100%; width: 3px; border-radius: 2px 0 0 2px; background: var(--origin-color-border-base-active)` (legacy `#aeb1dd`); `opacity: 0; transition: transform 254ms cubic-bezier(0.19,1,0.22,1), opacity 160ms …`; `.Focus-LABEL_SWITCHER` → `opacity: 1`; `.Focus-THREAD_MESSAGES/.Focus-COMPOSE_FORM/.Focus-POP_OUT_COMPOSE_FORM` → `transform: translateX(15px) scaleY(0.8)` |

### 3.4 Key chip inside the switcher (`.Key.Key-labelSwitcher`)

| Property | Light / Dark | Legacy snow / carbon |
|---|---|---|
| background | `var(--origin-color-background-key-default)` | `#abb7c5` / `#555b64` |
| color | `var(--origin-color-text-light-default)` | `#fff` / `hsla(0,0%,100%,.8)` |
| position | `position: relative; top: -1px` | same |
| `.Key.Key-sequence-divider.Key-labelSwitcher` (the `then` chip) | `background: rgba(0,0,0,0); color: var(--origin-color-text-base-subdued)` | `rgba(0,0,0,0)`; color `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.45)` |

### 3.5 Folder tab

| Selector | Property | Value |
|---|---|---|
| `.Folder-container` | | `display: flex; margin-right: 1.5rem; max-width: 100%`; `:last-child` `margin-right: 1rem`; `.hasBullet` `margin-right: 8px` |
| `.Folder-container.Folder--hidden` | | `max-width: 0; margin-right: 0; opacity: 0; overflow: hidden; pointer-events: none; transition: opacity 250ms cubic-bezier(0.19,1,0.22,1), max-width 250ms cubic-bezier(0.19,1,0.22,1) 50ms, margin-right 250ms cubic-bezier(0.19,1,0.22,1) 50ms` |
| `.Folder-name` | | `display: flex; max-width: 100%; white-space: nowrap; color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.4)` / `hsla(0,0%,100%,.4)`); `.isInboxZero` → `color: hsla(0,0%,100%,.4); transition: color 150ms ease` |
| `.Folder-name:hover` | | `cursor: pointer; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.6)` / `hsla(0,0%,100%,.6)`) |
| `.Folder-name.isSelected` | | `color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.85)`) |
| `.Folder-name.isEmojiOnlyFolderName` | | `opacity: .6`; hover/selected `opacity: 1` (name matches `/^\p{Extended_Pictographic}+$/u`) |
| `.Folder-name:focus(-visible) .Folder-name-label` | | `box-shadow: 0 2px var(--origin-color-border-base-active)` (legacy `0 2px #aeb1dd`) |
| `.Folder-name-label` | | `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` |
| `.Folder-count` | | `margin-left: 5px; font-size: 12px; font-weight: normal; line-height: 24px; position: relative; top: 1px; color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.25)` / `hsla(0,0%,100%,.25)`, `font-variant: all-petite-caps; font-size/line-height: inherit; top: unset`) |
| `.isSelected .Folder-count` | | `color: var(--origin-color-text-base-subdued)` (legacy `.35` black/white) |
| `.Folder-count` width anim | | `--charSize: 8px; width: var(--charSize); transition: width 100ms 250ms ease-in-out`; `.Folder-count-double-digit` ×2; `.Folder-count-triple-digit` ×3; `.Folder-count-incomplete` +1 char (2/3/4) |
| `.Folder-count-plus` | | `position: relative; top: 0; margin: 0 1px` (legacy `top: 1px; margin: 0`) |
| `.Folder-bullet` | | `padding-left: 8px` (`5px` when after a count); `color: var(--origin-color-text-base-accent)` (legacy `.3` black/white) |
| `.Folder-auto-label-icon` | | `margin-left: 5px` |
| `.Folder-settings` | | `margin-left: 24px; cursor: pointer; opacity: 0; transition: opacity 150ms ease; position: relative; top: -2px` (legacy `top: 0`); `.Folder-container:hover` → `opacity: 1` (legacy `.4`, hover `.6`); hover/focus-visible sets `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)`; svg `vertical-align: middle`; legacy fill `#000` / `#fff` |
| `.ThreadListView:not(.isVisible) .Folder-name` | | `visibility: hidden`; `@media print` non-selected folders `display: none !important` |

Folder font-size/weight is inherited: `_renderFolders()` renders inside `div.ThreadList-header-label` (JS 363496), whose type is `font-size: 16px` (`calc(16px + 1px)` @1dppx), `font-weight: normal`, `line-height: 24px`, Adelle/SuperMailSans stack (CSS 158599–158620).

### 3.6 ThreadLabel chip

| Selector | Property | Value |
|---|---|---|
| `.ThreadLabel-clickable` | | `background: transparent; cursor: pointer; border: 0` |
| `.ThreadLabel-clickable:hover .ThreadLabel` | | `box-shadow: 0 1px 3px 0 rgba(0,0,0,.3)` (carbon `rgba(0,0,0,.7)`); `:active` → `box-shadow: none` |
| `.ThreadLabel` | type | `font-size: 10px; font-weight: bold; line-height: 12px; letter-spacing: 0; text-transform: lowercase; white-space: nowrap; text-overflow: ellipsis; overflow: hidden` |
| | box | `display: inline-block; position: relative; top: -1px (1dppx: 1px); vertical-align: middle; padding: 3px 4px 1px 4px; border-radius: 2px; max-width: 100px; box-shadow: none; transition: box-shadow 250ms` |
| | color | Light/Dark `var(--label-foreground-color)`; legacy snow `#fff`, carbon `#27292d` |
| | background | `var(--label-background-color)` (legacy themes also set literal `background:` per color, below) |
| `.ThreadLabel-removable .ThreadLabel` | | `padding-right: 16px` |
| `.ThreadLabel-remove-icon` | | `cursor: pointer; position: absolute; right: 4px`; `svg { width: 8px; height: 8px }`; path fill `var(--origin-color-icon-base-default)` (legacy `#fff`) |
| `.ThreadLabel.ThreadLabel--disabled` | | `background: #fff; color: rgba(0,0,0,.4); outline: 1px solid rgba(0,0,0,.1); outline-offset: -1px` |
| `.isSelected .ThreadLabel:not(.ThreadLabel-icon-share)` (selected row) | | `background: var(--origin-color-fill-light-default)` (legacy `#fff`); `color: var(--origin-neutral-60)` (legacy `rgba(0,0,0,.5)`) |
| `.ThreadListItem .ThreadLabel-clickable, .ThreadListItem .ThreadLabel-sharing` | | `display: inline-block; position: relative; top: calc(-1*calc(8px + 2px)); height: 36px; line-height: 36px; margin-right: 6px` |
| `.ThreadListItem .ThreadLabel-icon-share` | | `display: inline-flex; padding: 0`; fill `var(--origin-color-icon-base-subdued)` (legacy `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`); selected row `var(--origin-color-icon-base-default)` (legacy `hsla(0,0%,100%,.8)`) |
| `.ThreadList.isUnreadMode .ThreadListItem.isRead:not(.isSelected) .ThreadLabel` | | `opacity: .65` |
| `.ThreadPane .ThreadLabel-clickable` | | `height: 28px; display: inline-block` |
| `.ThreadPane-header-labels` | | `display: inline-block; font-size: 21px (22px @1dppx); font-weight: normal; line-height: 32px; position: relative; top: 3px` |
| `.ThreadPane .ThreadLabel` | | `margin-right: 6px; top: 0` |
| `body.griddy .ThreadLabel` (debug grid) | | ignore |

### 3.7 Label colour palette

A chip receives two classes: `background-{bg}` and `text-{fg}`. `{bg}`/`{fg}` are either a **named** colour or a Gmail **hex** (no `#`, lowercased). Each class sets `--label-background-color` / `--label-foreground-color`; `.ThreadLabel` consumes them. (`.AutoLabelTemplate` and `.AutoLabelTemplateDetailDialog` share the same colour rules.)

**Named colours** (hashed from label name; also `watermelon` for Spam/Sharing, `default` for Trash, `sea`, `external`):

| name | legacy bg (both legacy themes, CSS 118160–118243) | `:root` fallback fg (CSS 8338–8470) | Light bg / fg | Dark bg / fg |
|---|---|---|---|---|
| default | `#b0bdd1` | `rgb(39,41,45)` | `--origin-mail-color-cobalt-10` / `-cobalt-90` | `-cobalt-90` / `-cobalt-10` |
| seoul | `#ccc6c3` | `rgb(39,41,45)` | `sienna-10` / `sienna-90` | `sienna-90` / `sienna-10` |
| pink | `#f3b9da` | `rgb(39,41,45)` | `pink-10` / `pink-90` | `pink-90` / `pink-10` |
| green | `#bdd1b0` | `rgb(39,41,45)` | `green-10` / `green-90` | `green-90` / `green-10` |
| purple | `#c5bbda` | `rgb(39,41,45)` | `violet-10` / `violet-90` | `violet-90` / `violet-10` |
| lavender | `#bbc5ef` | `rgb(39,41,45)` | `orchid-10` / `orchid-90` | `orchid-90` / `orchid-10` |
| orange | `#efc5ad` | `rgb(39,41,45)` | `orange-10` / `orange-90` | `orange-90` / `orange-10` |
| graypink | `#d3b9c5` | `rgb(39,41,45)` | `magenta-10` / `magenta-90` | `magenta-90` / `magenta-10` |
| watermelon | `#ef8e8e` | — (no fallback rule) | `red-10` / `red-90` | `red-90` / `red-10` |
| sea | `#b2cae5` | — | `blue-10` / `blue-90` | `blue-90` / `blue-10` |
| external | `#fbbc04` | — | `ochre-10` / `ochre-90` | `ochre-90` / `ochre-10` |

How the legacy text colour really resolves: legacy `.Theme-snow:not(.Theme-light)` / `.Theme-carbon:not(.Theme-dark)` chips do **not** consume `--label-foreground-color`; their text is the plain `.ThreadLabel { color: #fff }` / `.Theme-carbon .ThreadLabel { color: #27292d }` rule (CSS 118137–118150), and the bg comes from the literal `background: #hex` rules above. The `rgb(39,41,45)` column is the `:root … .ThreadLabel.background-{name}`, `:host …` and `[data-origin-theme=superhuman][data-origin-mode=dark].Theme-legacy-origin.Theme-dark …` fallback block, which also sets `--label-background-color` to the same legacy hex and exists only for the eight hashed colours (it is what the *legacy-origin dark* theme reads through `.Theme-dark .ThreadLabel { color: var(--label-foreground-color) }`).

All token names are `var(--origin-mail-color-{family}-{step})`; see the design-token spec for values. The same selectors also exist for `.AutoLabelTemplate` / `.AutoLabelTemplateDetailDialog`, which additionally receive `--label-background-subdued-color` (`{family}-80`) and `--label-background-icon-color` (`{family}-40`, legacy literal hex) — consumed only by Auto Label UI (e.g. CSS 168063 `color-mix(var(--origin-color-background-base-subdued), var(--label-background-subdued-color) 15%)`), out of scope here.

**Gmail hex colours** (Gmail's fixed label palette; 119 hexes, verified 1:1 against CSS 118436–128392). For every hex `X` the stylesheet emits this cascade (each selector is repeated for `.AutoLabelTemplate` / `.AutoLabelTemplateDetailDialog`):

| Selector | Sets | Meaning |
|---|---|---|
| `.ThreadLabel.background-X` | `--label-background-color: #X; --label-foreground-color: #fff` | theme-less base. Legacy themes read the bg var (`.ThreadLabel { background: var(--label-background-color) }`) but **not** the fg var — legacy text is `#fff` (snow) / `#27292d` (carbon) from the plain `.ThreadLabel` rule |
| `.Theme-light .ThreadLabel.background-X`, `.Theme-dark .ThreadLabel.background-X` | `bg = A`, `fg = B` | Origin default for both modes (no inversion by itself) |
| `.ThreadLabel.text-X` and `.Theme-light div .ThreadLabel.text-X`, `.Theme-dark div .ThreadLabel.text-X` | `fg = A` | the *text* class maps the hex to its own `A` token |
| `.ThreadLabel.background-X.text-X`, `.Theme-light div .ThreadLabel.background-X.text-X` | `fg = B` | same hex for bg and text (Superhuman's default when `textColor === backgroundColor` or the colours flag is off) → contrasting pair A/B |
| `.Theme-dark div .ThreadLabel.background-X.text-X` | `bg = B`, `fg = A` | **dark inversion happens only when both classes share the hex** |

Consequences: Light with equal hexes = `A/B`; Dark with equal hexes = `B/A`; with *different* hexes (`background-X text-Y`, flag `external-gmail-label-colors`) both modes render `bg = A(X)`, `fg = A(Y)` — Gmail's own light-palette pairing, no inversion.

Grey exceptions (CSS 128350–128390): for `94c6c9`, `bdbdbd`, `999999` → `.Theme-dark div .ThreadLabel.background-X` sets `bg = #373835` (literal); `.Theme-light div …background-X.text-X` forces `bg steel-10 / fg steel-90`; `.Theme-dark div …background-X.text-X` forces `bg #373835 / fg steel-10`. So `999999` effectively renders steel-10/steel-90 (light) and `#373835`/steel-10 (dark) whenever text==bg, despite its base `steel-40/steel-100` row below.

| hex | A (light bg) | B (light fg) | hex | A | B | hex | A | B |
|---|---|---|---|---|---|---|---|---|
| 000000 | charcoal-100 | charcoal-10 | 04502e | moss-90 | moss-10 | 076239 | forest-80 | forest-0 |
| 094228 | storm-100 | storm-10 | 0b4f30 | forest-90 | forest-10 | 0b804b | forest-60 | forest-0 |
| 0d3472 | cobalt-90 | cobalt-10 | 0d3b44 | green-90 | green-10 | 149e60 | green-60 | green-0 |
| 16a765 | moss-40 | moss-100 | 16a766 | forest-40 | forest-100 | 1a764d | green-80 | green-0 |
| 1c4587 | cobalt-80 | cobalt-0 | 285bac | cobalt-60 | cobalt-0 | 2a9c68 | storm-40 | storm-100 |
| 2da2bb | blue-60 | blue-0 | 3c78d8 | navy-40 | navy-100 | 3d188e | violet-80 | violet-0 |
| 3dc789 | green-40 | green-100 | 41236d | violet-90 | violet-10 | 42d692 | moss-30 | moss-100 |
| 434343 | charcoal-80 | charcoal-0 | 43d692 | green-30 | green-100 | 44b984 | forest-30 | forest-100 |
| 464646 | slate-80 | slate-0 | 4986e7 | blue-40 | blue-100 | 4a86e8 | cobalt-40 | cobalt-100 |
| 594c05 | yellow-100 | yellow-10 | 653e9b | orchid-80 | orchid-0 | 662e37 | magenta-90 | magenta-10 |
| 666666 | charcoal-60 | charcoal-0 | 684e07 | yellow-90 | yellow-10 | 68dfa9 | storm-30 | storm-100 |
| 6d9eeb | navy-30 | navy-100 | 711a36 | pink-80 | pink-0 | 7a2e0b | orange-100 | orange-10 |
| 7a4706 | ochre-90 | ochre-10 | 822111 | cinnamon-90 | cinnamon-10 | 83334c | magenta-80 | magenta-0 |
| 89d3b2 | forest-20 | forest-100 | 8a1c0a | sienna-90 | sienna-10 | 8da2d8 | navy-10 | navy-90 |
| 8e63ce | orchid-60 | orchid-0 | 94c6c9 | steel-10 | steel-90 | 94c6c938 | steel-10 | steel-90 |
| 95bbc6 | storm-10 | storm-90 | 98d7e4 | storm-20 | storm-100 | 994a64 | magenta-60 | magenta-0 |
| 999999 | steel-40 | steel-100 | a0eac9 | green-20 | green-100 | a2dcc1 | steel-30 | steel-100 |
| a46a21 | ochre-80 | ochre-0 | a479e2 | violet-40 | violet-100 | a4c2f4 | blue-30 | blue-100 |
| a8bbd2 | navy-10 | navy-90 | aa8831 | olive-80 | olive-0 | ac2b16 | cinnamon-80 | cinnamon-0 |
| adcd98 | forest-10 | forest-90 | b0bdec | blue-10 | blue-90 | b3efd3 | blue-20 | blue-100 |
| b65775 | pink-40 | pink-100 | b694e8 | violet-30 | violet-100 | b6cff5 | navy-20 | navy-100 |
| b99aff | orchid-30 | orchid-100 | b9e4d0 | steel-20 | steel-100 | bcb4ee | violet-10 | violet-90 |
| bdbdbd | steel-10 | steel-90 | bdd1b0 | steel-10 | steel-90 | beb7c0 | cobalt-10 | cobalt-90 |
| c2c2c2 | pewter-30 | pewter-100 | c6f3de | forest-10 | forest-90 | c9daf8 | cobalt-20 | cobalt-100 |
| cc3a21 | cinnamon-60 | cinnamon-0 | cca6ac | slate-30 | slate-100 | cccccc | charcoal-20 | charcoal-100 |
| cf8933 | sienna-40 | sienna-100 | d0bcf1 | violet-20 | violet-100 | d5a1d7 | violet-10 | violet-90 |
| d5ae49 | lime-30 | lime-100 | e07798 | pink-30 | pink-100 | e09f81 | cinnamon-10 | cinnamon-90 |
| e39494 | red-10 | red-90 | e3d7ff | navy-10 | navy-90 | e4c450 | ochre-10 | ochre-90 |
| e4d7f5 | violet-10 | violet-90 | e66550 | red-30 | red-100 | e7e7e7 | charcoal-10 | charcoal-90 |
| eaa041 | sienna-30 | sienna-100 | ebdbde | pewter-10 | pewter-90 | efa093 | cinnamon-20 | cinnamon-100 |
| efefef | slate-10 | slate-90 | f1b1a3 | sienna-10 | sienna-90 | f1b1d5 | red-10 | red-90 |
| f2b2a8 | sienna-20 | sienna-100 | f2c960 | ochre-30 | ochre-100 | f3f3f3 | slate-5 | slate-90 |
| f691b2 | magenta-30 | magenta-100 | f691b3 | blush-20 | blush-100 | f6c5be | pink-20 | pink-100 |
| f7a7c0 | red-20 | red-100 | fad165 | yellow-30 | yellow-100 | fb4c2f | cinnamon-40 | cinnamon-100 |
| fbc8d9 | blush-10 | blush-90 | fbd3e0 | red-10 | red-90 | fbe983 | yellow-20 | yellow-100 |
| fcda83 | ochre-20 | ochre-100 | fcdee8 | pink-10 | pink-90 | fce8b3 | ochre-10 | ochre-90 |
| fdedc1 | lime-10 | lime-90 | fef1d1 | orange-10 | orange-90 | ff7537 | cinnamon-30 | cinnamon-100 |
| ffad46 | ochre-40 | ochre-100 | ffad47 | orange-40 | orange-100 | ffbc6b | orange-30 | orange-100 |
| ffc8af | cinnamon-10 | cinnamon-90 | ffd6a2 | orange-20 | orange-100 | ffdeb5 | yellow-10 | yellow-90 |
| ffe6c7 | sienna-10 | sienna-90 | ffffff | steel-0 | steel-90 | | | |

Outlook categories use `preset0`…`preset24` classes (`.ThreadLabel.background-presetN` + `.text-presetN`, CSS 127953–128345 Origin, 128393–128590 legacy). Same pattern as named colours: Light `bg {family}-10 / fg {family}-90`, Dark `bg {family}-90 / fg {family}-10`; legacy themes use the literal bg and the plain `.ThreadLabel` text colour.

| preset | family | legacy bg | preset | family | legacy bg | preset | family | legacy bg |
|---|---|---|---|---|---|---|---|---|
| 0 | orange | `#f4c898` | 9 | pink | `#f1b1d5` | 18 | olive | `#bcc888` |
| 1 | cinnamon | `#e8c0a0` | 10 | pewter | `#beb7c0` | 19 | moss | `#a4b890` |
| 2 | blush | `#f1b1a3` | 11 | cobalt | `#b0bdec` | 20 | storm | `#95bbc6` |
| 3 | yellow | `#e8e088` | 12 | charcoal | `#a4a4ac` | 21 | forest | `#90b8a0` |
| 4 | field | `#adcd98` | 13 | steel | `#a8bbd2` | 22 | navy | `#8898c0` |
| 5 | green | `#a0cc98` | 14 | slate | `#a8c9d2` | 23 | magenta | `#e898c8` |
| 6 | lime | `#b0d498` | 15 | red | `#e89898` | 24 | orchid | `#c8a8dc` |
| 7 | blue | `#94c6c9` | 16 | ochre | `#dcc888` | | | |
| 8 | violet | `#bcb4ee` | 17 | sienna | `#d8b898` | | | |

(`preset12` = charcoal is what Graph colour `"none"` maps to, §4.1.)

### 3.8 Palette tick (`.Command-item .Command-item-tick`)

`display: inline-block; width: 14px; height: 11px; position: relative; top: 6px; background-image: url(data:image/svg+xml;base64,…)` — a 14×11 white check path `M1 5.142L4.858 9l7.587-7.587`, `stroke-width: 2; stroke: #FFF; fill: none`. A following `.Key` gets `margin-left: 8px`.

---

## 4. Behaviour & interactions

### 4.1 Label model (`LabelStore`, JS 267683–268000)

Label object shape (also the SQLite row):

```ts
interface Label {
  id: string;            // Gmail label id ("INBOX", "Label_123"), Outlook folder id, "outlook-category:{name}" or SH_* virtual id
  name: string;          // display name ("Parent/Child" for nested)
  slug: string;          // URL slug
  type: "system" | "user" | "superhuman" | "hidden";
  localName?: string|null;        // Outlook localized name
  isOutlookCategory?: boolean; isOutlookMasterCategory?: boolean;
  color?: string;        // named colour | "#rrggbb" | "presetN"
  textColor?: string; backgroundColor?: string;   // Gmail label.color.{textColor,backgroundColor}
  aliases?: string[];    // Outlook system folders: SH_ARCHIVED ["Archive"], SENT ["Sent"], SPAM ["Spam"], TRASH ["Trash"]
  autoLabelName?: string;
}
```

Indexes: `list`, `byId`, `bySlug`, `byName`, `byType.{user,system,superhuman}`. `list` = `[SH_IMPORTANT, SH_OTHER, …provider labels (type !== "hidden")…]` + any missing of `SH_ARCHIVED, SH_SCHEDULED, SH_SNOOZED, SH_MUTED (Gmail only), SH_SNIPPETS, SH_KNOWLEDGE_BASE (if KB enabled)`. Built-in slug aliases: `important, other, all, archived→SH_ARCHIVED, done→SH_ARCHIVED, scheduled, snoozed→SH_SNOOZED, reminders→SH_SNOOZED, muted, snippets, knowledge-base, inbox`. Microsoft: `SH_MUTED` deleted; `STARRED.name = "Flagged"`, `STARRED.slug = "flagged"`.

Key predicates:

| Method | Rule |
|---|---|
| `homeLabel()` | `settings.unifiedInbox ? INBOX : SH_IMPORTANT` |
| `isUserLabel(id)` | `type === "user"` and not `isSuperhumanLabelInGmail` (name starts with `[Superhuman]`, or is an Auto Label) and not `isSuperhumanLabelInOutlook` |
| `shouldDisplayOnThread(id)` | `isUserLabel(id)` |
| `isSuperhumanLabel(id)` | id in `SH_IMPORTANT, SH_OTHER, SH_ALL, SH_ARCHIVED, SH_SCHEDULED, SH_SNOOZED, SH_MUTED, SH_SNIPPETS, SH_KNOWLEDGE_BASE` or a split-inbox id (`SH_SPLIT_INBOX_*`) |
| `_isBlacklisted(l)` | id in coloured-star list (`RED_CIRCLE … YELLOW_STAR`, 12 ids) or name `"scheduled"`/`"snoozed"` on a non-SH label |
| `labelsForMoveTo()` | all labels minus `CATEGORY_FORUMS, CATEGORY_PERSONAL, CATEGORY_PROMOTIONS, CATEGORY_SOCIAL, CATEGORY_UPDATES, CHAT, DRAFT, IMPORTANT, SENT, SH_KNOWLEDGE_BASE, SH_MUTED, SH_SCHEDULED, SH_SNIPPETS, SH_SNOOZED, UNREAD`, star ids, hidden `[Superhuman]` labels (unless AI auto label), blacklisted, and on MS `SH_MUTED`, `Deleted Items/*`, auto labels |
| `labelsForAdd()` | as above plus removes `INBOX, SH_ARCHIVED, SH_IMPORTANT, SH_OTHER, SPAM, TRASH`; MS: only auto labels or master categories |
| `labelsForGoTo()` | `list` with `SH_ALL` inserted at index 2; removes `CATEGORY_*, CHAT, IMPORTANT, UNREAD`, star ids, hidden labels (unless visible auto label), blacklisted; removes `SH_IMPORTANT/SH_OTHER` when unified inbox; always keeps the Auto-Archive label |
| `slugifyLabelName(n)` | `n.replace(/([&()]|\s)/g, "-").toLowerCase()` |
| `getDisambiguatedAutoLabelName(n)` | `` `${n} (Auto Label)` `` / slug `` `${slug}-auto-label` `` |
| `computeLabelChangeToMoveThread(cur, dest)` | see §4.9 |
| `getSafeLabelIdForLastUsed(l)` | auto labels → `Superhuman_AI={name with /[^a-zA-Z0-9=_-]/g→"__"}`, else `id` |

Colour assignment (`_getLabelColor`): string `color` → as is; object with `backgroundColor` → that hex; `SPAM` → `"watermelon"`; `TRASH` → `"default"`; auto-label colour if any; else **hash of name** over `["default","seoul","pink","green","purple","lavender","orange","graypink"]`:

```ts
function hash(s){ let h=0; for (const ch of s.toLowerCase()) h = ((h<<5) - h + ch.charCodeAt(0)) | 0; return h; }
color = palette[Math.abs(hash(name)) % palette.length];
```
Outlook categories created by Superhuman use the same hash over `preset0…preset24`; existing categories keep Graph's `color` (`"none"` → `preset12`).

### 4.2 System / virtual labels

| id | slug | name | type | Go-to keys | URL | Notes |
|---|---|---|---|---|---|---|
| `INBOX` | `inbox` | Inbox | system | `G` then `I` | `/inbox` | shown in switcher as home when unifiedInbox |
| `SH_IMPORTANT` | `important` | Important | superhuman | `G` then `I` | `/inbox` | home label when split (non-unified) inbox |
| `SH_OTHER` | `other` | Other | superhuman | `G` then `O` | `/inbox/other` | |
| `SH_ALL` | `all` | All Mail | superhuman | `G` then `A` | `/label/all` | go-to only (index 2 in go-to list) |
| `SH_ARCHIVED` | `done` | Done | superhuman | `G` then `E` | `/label/done` | Gmail: derived; Outlook: real "Archive" folder renamed "Done" |
| `SH_SCHEDULED` | `scheduled` | Scheduled | superhuman | — | `/label/scheduled` | |
| `SH_SNOOZED` | `reminders` | Reminders | superhuman | `G` then `H` | `/label/reminders` | |
| `SH_MUTED` | `muted` | Muted | superhuman | `G` then `M` | `/label/muted` | Gmail only; listed only if `userSettings.hasUsedMute` |
| `SH_SNIPPETS` | `snippets` | Snippets | superhuman | `G` then `;` | `/label/snippets` | |
| `SH_KNOWLEDGE_BASE` | `knowledge-base` | Knowledge Base | superhuman | — | `/knowledge-base` | AI only |
| `SH_SIGNATURES` | `signatures` | Signatures | superhuman | — | — | internal |
| `SENT` | `sent` | Sent | system | `G` then `T` | `/label/sent` | |
| `STARRED` | `starred` (MS `flagged`) | Starred (MS "Flagged") | system | `G` then `S` | `/label/starred` | |
| `UNREAD` | `unread` | Unread | system | — | filter | |
| `DRAFT` | `draft` | Drafts | system | `G` then `D` | `/label/draft` | |
| `TRASH` | `trash` | Trash | system | `G` then `#` | `/label/trash` | |
| `SPAM` | `spam` | Spam (MS chip "Junk", hint "Junk Email") | system | `G` then `!` | `/label/spam` | |
| `THREAD_SHARING` | `sharing` | Sharing | — | — | — | pseudo label → share-icon chip, colour watermelon |
| `SH_AI_HOMEPAGE` | — | Home | — | — | `/home` | AI home folder tab |
| Gmail categories `CATEGORY_PERSONAL/_SOCIAL/_PROMOTIONS/_UPDATES/_FORUMS`, `IMPORTANT`, `CHAT` | — | — | system | — | — | never shown; used for Important/Other moves |
| `[Superhuman]`, `[Superhuman]/ru`, `[Superhuman]/Is Snoozed`, `[Superhuman]/Muted` | — | — | user (hidden) | — | — | created by BG with `labelHide/hide`; store reminder-unread, snoozed, muted |

URL building (JS 315011, 315168): account prefix `/{email}` when Electron or >1 account; `labelSlug === "other"` → `/inbox/other`; `important`/`inbox` → `/` (or `/inbox` when AI-home default); `knowledge-base` → `/knowledge-base`; everything else → `/label/{encodeURIComponent(slug)}`; filters → `?filters=…`; thread → `/thread/{id}`. On load, `bySlug[slug] || byId[slug] || homeLabel()`; `important`/`other` under unified inbox and `inbox` under split inbox redirect to home.

### 4.3 How a thread's lists are derived (Gmail) — `ListRouter.getListIdsForThread` (JS 243973)

Starting from `thread.labelIds`:

1. `SPAM` present and every message has `SPAM` → `["SPAM"]` (+`"UNREAD"` if unread). Stop.
2. Muted → drop `INBOX`, add `SH_ARCHIVED, SH_ALL, SH_MUTED`. Stop.
3. Knowledge-base entity → `["SH_KNOWLEDGE_BASE"]`.
4. Pure draft thread (has `DRAFT`, not `SH_ARCHIVED`, only draft labels) and not discarded/sending: signature → `["SH_SIGNATURES"]`; snippet → `["SH_SNIPPETS"]`; phishing report → `["SH_NOWHERE"]`; else add `SH_IMPORTANT` + `INBOX` (drafts live in Important).
5. In `INBOX` and shared → add the "shared" split id.
6. Recent failed draft → add `SH_IMPORTANT, INBOX`. Not discarded → add `SH_ALL`. Scheduled/offline draft → `SH_SCHEDULED`. Time reminder → `SH_SNOOZED`. Reminder-unread → `UNREAD`.
7. In `INBOX` without `SH_IMPORTANT/SH_OTHER`: any message `isInImportant()` (Gmail `IMPORTANT`, Outlook `inferenceClassification: focused`) or a comment mentions me → `SH_IMPORTANT`, else `SH_OTHER`.
8. **Done**: if not in `INBOX`, not a pure draft, not discarded, and provider is Gmail → add `SH_ARCHIVED`. (Outlook has a real Archive folder, so nothing is derived.)
9. Last message from me → `SH_NO_REPLY`. In inbox: matching splits are appended; unless a split has `leaveThreadsInImportantOther`, `SH_IMPORTANT/SH_OTHER` are removed. Comment by me → `SENT`.

`isDone()`: Gmail = listIds includes `SH_ARCHIVED`; Outlook = not in `INBOX` and not `SH_SNIPPETS`. `isInInbox()` = listIds has `INBOX`/`SH_IMPORTANT`/`SH_OTHER`/`SH_INBOX`. Label presenter `isInbox()` = id in `SH_IMPORTANT, SH_OTHER, INBOX`; a thread is *not* in the plain `INBOX` list unless it has `SH_IMPORTANT` or `SH_OTHER`.

### 4.4 Visible labels on a thread (`Thread.getLabels(labels, {visible, showAI, autoLabelsByProviderId})`, JS 244335)

`labelIds → byId → sorted by compareLabelsNumerically(name)` (`localeCompare(…, {numeric:true})`), then kept if `shouldDisplayOnThread(id)` (user labels) or id ∈ {`TRASH`,`SPAM`} or (showAI and is an Auto Label).

- **Thread row** (`ThreadListItem._computeLabels`): additionally `TRASH` only in search views; `SPAM` only when every message is spam; hides the label the current list is already filtering by (`matcher.isLabelQuery(label)`); `showAI = canActivateAIFeatures()`.
- **Thread pane header** (`_getDisplayLabels`): prepends `SH_MUTED` chip when muted; `TRASH` only if `matcher.includesTrash()`, `SPAM` only if `includesSpam()`; auto labels only if visible (`d5.sI`).
- `getRemoveAllLabelIds()` = visible labels (showAI true) + `"INBOX"` if in inbox.

### 4.5 ThreadLabel chip behaviour (`UW`, JS 324365)

| Prop | Effect |
|---|---|
| `label` | name = `autoLabel.name ?? label.localName ?? label.name`; `SPAM` on Microsoft → `"Junk"` |
| `onClick(e, label)` | wrapped; `stopPropagation` unless `stopPropagation:false`. Thread pane header: `ShowThreadListView(label, {source: MESSAGE_LIST})` (navigates to that label). Thread row: `props.onClickLabel` (same navigation; see ThreadList spec) |
| `onRemove` | renders `.ThreadLabel-remove-icon` (close icon), adds `.ThreadLabel-removable`, click stops propagation and calls `onRemove()` |
| `isDisabled` | adds `.ThreadLabel--disabled`, suppresses inline bg |
| `isSelected` | suppresses inline bg (row-selected styling takes over) |
| colour classes | with flag `external-gmail-label-colors`: `bg = (backgroundColor ?? color)`, `fg = (textColor ?? color)`; otherwise both = `color`; strip `#`, lowercase → `background-{bg} text-{fg}` |
| inline style | legacy themes (`snow`,`carbon`,`auto` without `external-origin-snow`): if `color` starts with `#`, `style.backgroundColor = color` |
| `title` | full name (chips are max-width 100px, ellipsised) |

### 4.6 Folder tab behaviour (JS 358891, 363100–363300)

- Count: `count = {total, unread, isComplete}`; shows `unread` when `isUnreadModeOn`, else `total`; hidden when falsy or `>= 1000` (`INBOX_COUNTS`); `10–99` → `.Folder-count-double-digit`, `>=100` → `.Folder-count-triple-digit`; incomplete → `.Folder-count-incomplete` + trailing `<span.Folder-count-plus>+</span>`.
- Inbox tabs: unified → one "Inbox" tab (`count = unifiedInboxCount = SH_IMPORTANT + SH_OTHER totals`, `isComplete` if INBOX complete or both complete); split → "Important" (`toggleImportant`) … splits … "Other" (`toggleOther`, hidden with `.Folder--hidden` when `_shouldShowSplit` false). `bullet` shown when exactly two folders and this is the first.
- Tooltip (HoverTrigger `attachment "top middle"`, `targetAttachment "bottom middle"`, delay `TOOLTIP_HOVER_WITH_DELAY`, `showOnFocus`): description (`.ThreadList-folder-tooltip-description`: `margin-bottom: 8px; white-space: pre-line; max-width: 224px; font-weight: 700` (legacy normal); `text-wrap: pretty; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; word-break: break-word`; `:last-child { margin-bottom: 0 }`; following key hint `~.KeyCode .KeyCode-text { color: var(--origin-color-text-light-subdued) (legacy inherit; `.Theme-legacy-origin` inherit !important); font-weight: normal (legacy inherit) }`, CSS 159697–159755) + key hint `Go to Important` [G][then][i] / `Go to Other` [G][then][o]. Only when `_hasMultipleFolders()`.
- Non-inbox view: a single selected `Folder` with `name = matcher.getName()`, `isAutoLabel` (sparkle icon) when the label is an Auto Label or the Auto-Archive label, `onSettingsClick` → Auto Label settings; **clicking it opens the LabelSwitcher** (`ToggleLabelSwitcherAction({source:"click_folder"})`).
- Home tab (`SH_AI_HOMEPAGE`, "Home") count = number of priority tasks.

### 4.7 LabelSwitcher behaviour (JS 387246–388230)

**Open / close**

| Trigger | Action |
|---|---|
| `left` arrow in thread list (`THREAD_LIST` region) | `ToggleLabelSwitcherAction({source:"left_key", showOnlyInPinnedFolderNav:true})` |
| click selected non-inbox Folder tab | `ToggleLabelSwitcherAction({source:"click_folder"})` |
| click `div.ThreadListView-hamburger-menu` (thread-list header, icon a11y `Switch folders`; tooltip `Show folders` [←] / `Hide folders` [→], or plain `Folders` when key hints are off) | `ToggleLabelSwitcherAction({source:"click_hamburger"})` (JS 363409, 363483) |
| `right` arrow in thread list while pinned nav is on and the switcher is the active left panel | `ToggleLabelSwitcherAction({source:"right_key"})` → close (JS 357961) |
| click `.LabelSwitcher-layer`, `esc`, `mod+right`, `right` (index>0), mouse leaves panel to the right (`offsetX > 0`) | close (`source:"close"`) |
| selecting a label (`enter`/click) | `onSelect` → close with `source:"select_label"` (not in pinned mode) then `ShowThreadListView(label, {source: LABEL_SWITCHER})` |
| switching split, opening search, etc. | closed by callers (`switch_split`, …) |
| `right` arrow in thread list (pinned nav) | closes when the switcher is the active left panel |

State lives at `contentPane.labelSwitcherVisible` (+ `labelSwitcherSource`); focus region `LABEL_SWITCHER`. `ToggleLabelSwitcherAction` (JS 242299–242330): opening sources `left_key | click_hamburger | click_folder` also call `setPinnedFolderNav(true)`; hiding with a source in `close | right_key | click_hamburger | click_folder` calls `setPinnedFolderNav(false)`. With pinned nav on and the Ask-AI panel active, an opening source only flips `leftPane.activePanel` to `labelSwitcher`; hiding while the left pane is visible flips it to `askAI` and focuses `SIDEBAR_AI_AGENT` (otherwise `setFocusToPrimaryRegion()`). `showOnlyInPinnedFolderNav:true` (the `left` key) is a no-op when the flag is off. Profiler events `ui.label_switcher_show/hide`. With flag `external-pinned-folder-nav` (and not demo) the switcher is *pinned* inside `.LeftPane.LeftPane-pinned-folder` (panel `leftPane.activePanel = "labelSwitcher" | "askAI"`), uses `LabelSwitcher-pinned/-on-top/-exiting/-skip-*` classes, no layer, and `onSelect` does not close.

**Row order / indices** (`id="label-switcher-item-{i}"`, 0 = account switcher):

1. System labels present in `labels`, ordered `INBOX, STARRED, DRAFT, SENT, SH_ARCHIVED, [Auto-Archive label], SH_SCHEDULED, SH_SNOOZED, SH_SNIPPETS, SH_MUTED (only if hasUsedMute), SPAM, TRASH`. The `INBOX` row always navigates to `homeLabel()`; shows `Inbox` + "Important • Other" reminder when not unified. Counts rendered for each system row (`INBOX` uses unified count, or `SH_IMPORTANT` count when split).
2. (Microsoft) Outlook folders = user labels that are not master categories, first 9, then `Show more` / `Show less` toggle row (expands; collapsing re-selects the toggle row); divider.
3. Divider; `Auto Labels` header (clickable → `AUTO_LABELS_SETTINGS` dialog when `canUseAutoLabels()`), auto-label rows (first 100, `Load More` row if `total - 100 >= 10`), each clicking the provider label (`labels.find(id === autoLabel.providerId)`; missing → bugsnag "Label not found for auto label: …").
4. User labels sorted `compareLabelsNumerically(name.replace(/^\[/,""))`; MS excludes `Deleted Items/*`; names containing `/` (non-category) group under a `.LabelSwitcher-header` with the parent segment and nested rows showing the remainder; first 100 then `Load More`.

`shouldComponentUpdate` is manual (state keys, label counts, auto labels name/visibility, counts, unread mode, account colour, focus region). `getDerivedStateFromProps` resets all `showAll*` when hidden.

**Keyboard (region LABEL_SWITCHER)**

| Keys | Action |
|---|---|
| `up` | move up (can reach index 0 only when not repeating) |
| `k`, `ctralt+k`, `p`, `ctralt+p` | move up, contained (min index 1) |
| `down`, `j`, `ctralt+j`, `n`, `ctralt+n` | move down (max `_lastLabelIndex()`) |
| `enter` | activate row (0 → account switcher command; system; outlook; show-more toggle; auto-labels header; auto label; load-more; user label) |
| `esc`, `mod+right` | close |
| `right` | index 0 → account switcher, else close |
| `mod+up`, `home`, `shift+k` | go to index 1 |
| `mod+down`, `end`, `shift+j` | go to last |
| `pagedown`, `space` / `pageup`, `shift+space` | page using `document.elementFromPoint(10, y)` with 24px margins |
| `tab`, `shift+tab` | prevented |

`ctralt` is Superhuman's own Mousetrap token: at registration it is replaced by `ctrl` on macOS and `alt` elsewhere (`getCtraltKey()`, JS 138890; `_shortcuts.push` 230270), and rendered as `control`/`alt` in key chips.

Mouse: `mouseenter` on a row sets the highlight (only if `mouseTracker.isMouseMoving`), `mousemove` adds `.isMousing` (reveals shortcut chips, slides counts), keyboard moves remove it; scroll > 0 adds `.isScrolled` (shows gradient).

**Shortcut chips & tooltip**: rows whose id is in the go-to map render `[G][then][X]` keys; tooltip (placement right, `attachment "middle left"`, `targetAttachment "middle right"`, `offset "2 -10"`, no timeout): `To go to {name} instantly, hit [G] then [X]`.

**Hint toasts on click** (`ShowHintTooltipAction`): `Next time, hit [G] then [{char}] to go to {folder} instantly!` with (E, Done), (D, Drafts), (I, Inbox), (M, Muted), (T, Sent), (;, Snippets), (H, Reminders), (!, Spam | "Junk Email" on MS), (S, Starred), (#, Trash); any other label: `Next time, hit [⌘][K] and enter the label to go there faster!`.

Account row: avatar from `profilePictureCache` (media-proxied) or initial with `ACCOUNT_COLORS[_ORIGIN][AccountColor.for(email)]`; click → `ToggleCommandAction(SwitchAccounts)` (disabled for demo account).

### 4.8 Keyboard shortcuts for label mutation (thread list + thread pane regions)

Regions: `THREAD_LIST, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, THREAD_MESSAGES_NEW_MESSAGES, ACTION_PANE, AUTO_RESPONSES` (JS 357691). Mousetrap strings:

| Key | Action | Notes |
|---|---|---|
| `e` | `ToggleMarkDoneAction(ids, {toggleTo:true, discardUntouchedAutoDrafts:true})` | no-op in Spam view |
| `shift+e` | same with `toggleTo:false` ("Mark not Done") | |
| `y` | `RemoveThreadFromListAction(ids, null)` — "Remove from Label" | |
| `[` | `RemoveThreadFromListAction(ids, +1)` — "Remove Label, Next" (MS: "Move to Archive, Next") | highlights next thread |
| `]` | `RemoveThreadFromListAction(ids, -1)` — "Remove Label, Previous" | |
| `shift+y` | exact selection: Gmail `RemoveAllLabelsAction`; MS → hint `MOVE`; no exact selection → hint `BULK_ACTION_REMOVE_LABELS` | |
| `!` | single Gmail thread with sender & not spam → `Spam` palette; else `ReportSpamAction` | |
| `#`, `del`, `\` (UK `#`), `alt+3` | `ToggleTrashAction` | |
| `s` | `ToggleStarredAction` | |
| `l` | open `Label` palette (`ZvD.Label`, shortcut `"l"`) | MS without AI → hint `MOVE` |
| `v` | open `Move` palette (`ZvD.Move`, shortcut `"v"`) | |
| `g i`/`g o`/`g s`/`g d`/`g t`/`g #`/`g !`/`g e`/`g m`/`g h`/`g ;`/`g a` | go to label (see §4.2) | sequence keys; bound by the go-to command system (spec 09) |
| `left` / `right` | open / close LabelSwitcher (see §4.7); shortcuts pane lists `←` as `Open Label Menu` (MS `Open Folder Menu`) | |
| `g l` (Gmail, pane entry `Go to Label …` G then L) / `g f` (MS, `Go to Folder …` G then F) | `ToggleCommandAction(CommandPalette, {initialValue: "go to "})` — opens the command palette pre-filled with `go to ` (JS 363675, 363765, 389425) | both bindings exist on both providers; only the pane label differs |

Compose form (region `THREAD_MESSAGES` with message id, Gmail only, flag `draftSyncing/enabled` + `external-draft-label-syncing-gmail`): `l` label palette, `y` remove from label, `shift+y` remove all labels (JS 281747).

Shortcuts help "Labels" section strings: `Move` V · `Add or Remove Label` L · `Remove Label` Y · `Remove Label, Next` [ · `Remove Label, Previous` ] · `Remove All Labels` shift Y (all but Move hidden on MS); "Conversations" section adds `Move to Archive, Next` [ / `Move to Archive, Previous` ] for MS.

### 4.9 Actions (modifiers) and their label deltas

All actions go through `BaseToggleAction.runModifiers` → per-thread modifier (`k5.A.create(type, threadId)…getModifier()`), `DismissThreadFromView(modifiers)`, `presenter.enqueueModifier`, toast with `Undo` (`key:"z"`), profiler `startThreadsAction(name)`. Gmail label edits ultimately call Gmail `threads.modify` (`changeLabels(threadId, add, remove)`); Outlook uses message moves between folders (`moveMicrosoftMessages({msgId:{source,destination}})`) and `inferenceClassification` updates.

| Action (profiler) | Gmail delta | Outlook | Toast (success) | Error toast |
|---|---|---|---|---|
| `ToggleMarkDoneAction` (`ui.thread_toggle_mark_done`) | done: `-INBOX`; not done: `+INBOX`, unmute, `-[Superhuman]/ru` | done: move msgs `INBOX → Archive(SH_ARCHIVED)`; undo: `→ INBOX` from current folder | `Marked as Done.` / `Marked as done, draft discarded.` / `Marked as done, drafts discarded.` / `Marked not Done.`; no-ops: `Already marked as Done.` / `Already marked not Done.` | `Sorry! Failed to mark as Done.` / `Sorry! Failed to mark not Done.` |
| `RemoveThreadFromListAction` (`ui.thread_remove_from_list`) | label = current list's label if it is a provider label and not `SENT`/SH_*; else `INBOX` (only if thread not done) → `-label` | move msgs `label → Archive` | `Removed from {name}.` / `Removed from label.` / `Marked as Done.` (+draft variants) | `Sorry! Failed to remove from label.` / MS `Sorry! Failed to move to Archive.` |
| `RemoveAllLabelsAction` (`ui.thread_remove_all_labels`) | `-getRemoveAllLabelIds()` (+`STARRED` when in a starred split) | n/a (hidden on MS) | `Removed all labels and marked as Done.` (every thread was in inbox) / `Removed all labels.` | `Sorry! Failed to remove labels.`; bulk: `You cannot remove all labels on conversations that have not loaded. Please clear your selection and try again.` |
| `AddLabelAction` (`ui.thread_add_label`) | `+label` (skips threads already in it) | `+category` | `Added to label {name}.` | `Sorry! Failed to add label.` |
| `RemoveLabelAction` (`ui.thread_remove_label`) | `-label` | `-category` | `Removed from label {name}.` / `Marked as Done.` when label is INBOX | `Sorry! Failed to remove from label.` |
| `MoveAction` (`ui.thread_move`) | `computeLabelChangeToMoveThread` (below) | folder move; Important/Other → `inferenceClassification` + `CATEGORY_PERSONAL` handling | `Moved to {name}.` / `Moved and Marked Done.` (MS `Moved.`) / `Marked as Spam.` (MS `Marked as Junk.`) / `Reminder removed and moved to {name}.` | `Sorry! Failed to move conversation.` |
| `ToggleTrashAction` (`ui.thread_toggle_trash`) | trash: `+TRASH -INBOX -SPAM` and discard all editable drafts; untrash: `+INBOX -SPAM -TRASH` | move to/from Deleted Items | `Moved to Trash.` / `Moved to Inbox.` / `Draft(s) discarded.` / `Snippet(s) discarded.` | `Sorry! Failed to move to Trash.` / `Sorry! Failed to move to Inbox.` |
| `ReportSpamAction` (`ui.thread_toggle_mark_spam`) | spam: `+SPAM -INBOX -TRASH`; unspam: `+INBOX -SPAM -TRASH` | move to/from Junk | `Marked as Spam.` / `Marked as Not Spam.` (MS `Junk`) | `Sorry! Failed to mark as Spam.` / `…as Not Spam.` |
| `ToggleStarredAction` (`ui.thread_toggle_star`) | star: `+STARRED` on `messageToStar()`; unstar: `-STARRED` (failSilently) | flag/unflag | `Starred.` / `Unstarred.` (MS `Flagged.` / `Unflagged.`) | drafts: `Sorry! Failed to star.` / `…unstar.` |
| `MoveToImportantOrOtherAction` | thread move + bulk `relabels.create` query `in:inbox from:"{addr}"` (+`in:spam`/`in:trash` if in those views) add/remove `CATEGORY_PERSONAL` vs `CATEGORY_SOCIAL/PROMOTIONS/UPDATES/FORUMS`; plus an importance-override modifier for the sender | add/remove `SH_IMPORTANT` | `Moving to Important: {addr}.` / `Moving to Other: {addr}.` | — |

**`computeLabelChangeToMoveThread(current, dest)`** (JS 267928):

| dest | toAdd | toRemove |
|---|---|---|
| `SH_IMPORTANT` or `INBOX` | `CATEGORY_PERSONAL`, `INBOX` (unless current is an inbox/split) | `SPAM, TRASH, CATEGORY_FORUMS, CATEGORY_PROMOTIONS, CATEGORY_SOCIAL, CATEGORY_UPDATES`, current |
| `SH_OTHER` | `CATEGORY_SOCIAL`, `INBOX` (unless current is inbox/split) | `SPAM, TRASH, CATEGORY_PERSONAL`, current |
| `SH_ARCHIVED` | — | `INBOX, SPAM, TRASH`, current |
| `SPAM` | `SPAM` | `INBOX, TRASH`, current |
| `TRASH` | `TRASH` | `INBOX, SPAM`, current |
| user label | dest | `INBOX, SPAM, TRASH`, current |

`current === "[Superhuman]/Muted"` is mapped to the real muted label id. Moving out of `SH_SNOOZED` also cancels the reminder (`cancelReminder({moveToInbox:false})`). `isMarkingDone(cur,dest)` = cur is inbox/split or dest is `SH_ARCHIVED`; `isMovingToInbox` = dest inbox/split or cur `SH_ARCHIVED`. Moving a thread while viewing a Split Inbox into Inbox/Important/Other shows hint `This conversation cannot move as it matches both this Split Inbox and {Inbox|Important|Other}.` instead of a toast.

Demo account quirk: `ToggleTrashAction` success toast becomes `Unsubscribed, and Trashed all from events@foundersummit.io.` when `isDemoAccount` (JS 287727). Undo of trash throws `Expected metadata for undo trash` when the stored undo metadata is missing (JS 287630).

Undo actions (`Undo{Add,Remove,RemoveAll,Move,ToggleTrash,ReportSpam,ToggleMarkDone,RemoveThreadFromList}Action`) replay the inverse delta with `refreshFromProvider`; error copies: `Sorry! Failed to undo add label.`, `Sorry! Failed to undo remove from label.`, `Sorry! Failed to undo remove labels.`

Draft threads: when `draftSyncing/enabled` and the provider flag is on (`external-draft-label-syncing-gmail` / `internal-draft-category-syncing-for-outlook`), label actions on drafts go through `/~backend/v3/drafts.modifyLabels` (`DRAFT` itself can never be removed; `INBOX`/`DRAFT` are ignored by remove-from-list).

### 4.10 Label palette (`LabelCommand`, JS 350557)

- Labels = `labelsForAdd()` minus non-visible auto labels; auto-labelled provider labels display the auto label's name.
- `commonListIds` = intersection of selected threads' `listIds()` (drafts: their draft `labelIds`).
- Scoring: with query → fuzzy `pU(name, query)` (+3 if in common); without → common 3, last-used 2, else 1. Ties: last-used desc, then numeric name compare.
- Row: `title = name`, `inUse = common` → tick; action: inUse → `RemoveLabelAction`, else `AddLabelAction`; both close the palette; add writes `settings["labelsLastUsed/{safeId}"] = ISO now`.
- Footer `Create label “{query}”` shown unless query (case-insensitive) is a reserved word — `chat, chatter, chats, done, draft, drafts, important, inbox, other, reminders, sent, snoozed, star, starred, todo, unread` — or equals an existing label name. Footer action: `CreateLabel(query)` → confirm dialog (title `Create Label`, text `Would you like to create the label "{name}"?`, ok `Create`) → Gmail `users.labels.create {name, labelListVisibility:"labelShow", messageListVisibility:"show"}` → `addCreatedLabel` (slug, colour, pushes to list, persists via `labelBackground.createLabelAsync`) → `AddLabelAction`, hide alert, close, focus default region. Errors: offline alert; `Sorry! Failed to create label.`; MS empty name `Label name cannot be empty.`; MS `CategorySizeTooLarge` → `Your Outlook category list is full. Delete unused categories in Outlook, then try again.`
- Disabled on MS without AI (hint `MOVE`). Palette shortcut skipped when every actionable thread is a draft and draft label syncing is off.

### 4.11 Move palette (`MoveCommand`, JS 350745)

- Labels = `labelsForMoveTo()` filtered by `isAllowedMoveDestination` (auto labels only if visible and Gmail; MS excludes AI labels); auto-label names substituted.
- Ordering: fuzzy score; ties → last-used desc; then ids in `[SH_OTHER, SH_IMPORTANT, SH_ARCHIVED, TRASH, SPAM]` sorted by *descending* index (Spam, Trash, Done, Important, Other) ahead of others; then numeric name.
- Filtering: hides `STARRED`; hides `SH_IMPORTANT`/`SH_OTHER` when unified inbox or when it is the current label. Key hints: `TRASH` → `#`, `SPAM` → `!`, `SH_ARCHIVED` → `E`; `inUse` tick on the current label (except those three).
- Row action: single thread with actionable sender and dest Important/Other → `MoveToImportantOrOther` palette; otherwise `MoveAction(ids, currentLabel, dest)`; writes `labelsLastUsed/{id}`.
- Footer `Create label “{q}”` (Gmail) / `Create folder “{q}”` (MS via `CreateFolder`: confirm title `Create Folder`, text `Would you like to create the folder "{name}"?`, ok `Create`; nested `a/b/c` creates hierarchy; `Folder name cannot be empty.`; `Sorry! Failed to create folder.`), then moves.

### 4.12 Move to Important / Other palette (JS 352269)

Rows: `Move conversation to {Other|Important}` (MoveAction, `labelsLastUsed/SH_*`); unless Spam/Trash view or the sender is me: `Move all conversations from {email} to {X}` and (Gmail, non-popular domain) `Move all conversations from {domain} to {X}` → confirm `Move {sender|domain} to {X}` / `Move all messages, including any future messages, from {addr}?` / ok `Move` / cancel `Cancel` → `MoveToImportantOrOtherAction`. In a Split Inbox view a hint replaces the toast (same copy as §4.9).

### 4.13 Mark Spam palette (JS 352688)

Rows: `Mark Spam` → `ReportSpamAction`; Gmail with sender: `Mark Spam, and block {email}` and `Mark Spam, and block {domain}` (non-popular) → `BlockAction({…, markSpam:true})`.

### 4.14 Command palette entries (JS 349300–349720, 389290)

| Title | Key chips | Aliases | Condition |
|---|---|---|---|
| `Label` | L | Gmail: `Add Label, Remove Label, Create Label, New Label, Tag, Create Tag, Remove Tag`; MS: `Add Label, Remove Label, Tag, Remove Tag` | hidden on MS without AI |
| `Remove from Label` | Y | `Remove from List` | |
| `Remove all Labels` | shift Y | `Remove all Labels and Mark Done`, `Remove all Labels and Archive` | exact selection, Gmail |
| `Move` | V | `Folder`, `File` | |
| `Mark Done` / `Mark not Done` | E / shift E | `Archive` / `Unarchive`, `Move to Inbox` | |
| `Trash` / `Remove from Trash` (MS `Delete` / alias `Trash`) | # | | |
| `Mark Spam` / `Mark not Spam` (MS title `Mark Junk`/`Mark not Junk`, alias Spam) | ! | | |
| `Star` / `Unstar` (MS `Flag` / `Unflag`) | S | `Flag`/`Remove Flag` | |
| `Move to Important` / `Move to Other` | | `Mark as Important` / `Mark as not Important` | single thread, split inbox mode, sender known |
| `go to {name}` | `G then X` when mapped | `go to {alias}` | one per `labelsForGoTo()`; MS name collisions add description `(folder)` / `(label)`; Knowledge Base requires AI |

Shortcuts pane (`?`) rows owned by this subsystem (JS 389322–389430): `Open Label Menu` / MS `Open Folder Menu` → `←`; `Go to Inbox/Starred/Drafts/Sent/Done/Reminders` …; `Go to Muted` G then M (hidden on MS); `Go to Snippets` G then ;; `Go to Spam` / MS `Go to Junk Email` G then !; `Go to Trash` / MS `Go to Deleted Items` G then #; `Go to All Mail` G then A; `Go to Label …` G then L / MS `Go to Folder …` G then F.

### 4.15 Thread-list right-click menu (`ThreadListContextMenu`, flag `external-threadlist-right-click-menu`)

Items (icon + `.ThreadListContextMenu-label` + `.ThreadListContextMenu-key`): `Mark done`/`Mark not done` (E / ⇧E; disabled in Spam view), `Remind me` (H), `Star`/`Unstar` (`Flag`/`Unflag`) (S), `Label` (L; disabled unless labels usable, exact selection, and not all-drafts without draft label sync), separator, `Reply` R / `Reply all` A / `Forward` F, separator, `Mark read`/`Mark unread` U, `Trash`/`Delete`/`Remove from trash` (#). Menu a11y label `Thread actions`.

### 4.16 Bulk (select-all) actions

When the selection is a "select all" (not exact), actions provide `getBulkActionParams()` → `{addLabelIds, removeLabelIds, actionType}` and the BG `bulkActions.createBulkAction` posts `/~backend/v3/relabels.create`; the list header shows `getBulkActionNotificationText()` (`Marking as Done.`, `Adding to label {name}.`, `Removing from label {name}.` / bare `Removing from label.` (no provider label on the current list, JS 278857), `Moving to {name}.`, `Moving to Trash.`, `Moving to Inbox.`, `Marking as Spam.`, `Marking as Not Spam.`, `Marking not Done.`). Rows show `.ThreadListItem-bulkStatus`. `BulkActionModel` display names: `Mark Done, Mark not Done, Star, Unstar, Mark Read, Mark Unread, Move to Label, Move to Important, Move to Other, Mute, Unmute, Add Label, Remove Label, Mark Spam, Mark not Spam, Trash, Remove from Trash, Change Label (fallback), Get Me To Zero`; MS: `Flag, Unflag, Move to Folder, Delete, Remove from Deleted Items`. In Spam/Trash views the query is scoped with `in:spam` / `in:trash`.

### 4.17 Outlook specifics

- Folders are labels with `type` `"system"` when `id !== providerLabelId` (well-known), else `"user"`; hidden folders → `"hidden"`. `Archive` is renamed `Done`; `SH_ARCHIVED` display `Archived` for slug purposes. Delta sync tracks `INBOX, SENT, RECOVERABLE_ITEMS_DELETIONS`; folder changes arrive via `labels.recentChanges`.
- Categories (`isOutlookMasterCategory`) are labels with id `outlook-category:{name}` only when the uppercased name collides with a system id (`SH_*`, `INBOX`, …), slug `outlook-category-{name}` (`-label`, `-label-2` dedupe); otherwise id = name. Colour from Graph (`presetN`), `"none"` → `preset12`.
- Chips: `SPAM` reads `Junk`; `STARRED` is `Flagged`; `Deleted Items/*` subfolders hidden from switcher/move lists.
- Switcher: folders section (first 9 + Show more) sits between system labels and user categories.

---

## 5. Data & API

### 5.1 Local storage (SQLite worker)

```sql
-- base schema (index/sql_schema.txt)
CREATE TABLE labels (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, slug TEXT, type TEXT);
-- actual INSERT used today (SQL 64137) implies migrated columns:
INSERT OR REPLACE INTO labels (id, name, slug, type, local_name, is_outlook_category,
  is_outlook_master_category, color, text_color, background_color) VALUES (?,?,?,?,?,?,?,?,?,?);
SELECT * FROM labels;  SELECT * FROM labels WHERE type = ?;  DELETE FROM labels;   -- replaceAll()
-- membership: list_ids(list_id, thread_id, sort) UNIQUE(list_id, thread_id); lists(id, page_token, min_sort, delta_token, catch_up_last_modified_datetime)
-- threads.in_spam_trash BOOLEAN; FTS column `labels` in thread_search / thread_search_fts5
-- inbox lists filter: list_id LIKE 'SH_SPLIT%' OR list_id IN ('SH_IMPORTANT','SH_OTHER')
```
`labelValues(l) = [id, name, slug, type, localName||null, +!!isOutlookCategory, +!!isOutlookMasterCategory, color||null, textColor||null, backgroundColor||null]`.

### 5.2 Background sync (`LabelBackground`, BG 81480–81700)

- **Gmail**: `GET https://content.googleapis.com/gmail/v1/users/me/labels` (endpoint `gmail.users.labels.list`, cost 1). Ensures the four `[Superhuman]…` labels exist (create with `labelListVisibility:"labelHide", messageListVisibility:"hide"`, ignore `LabelExistsError`/409). Maps `{id, name: rename[id] ?? name, slug: slugify(name), type, localName:null, textColor: color?.textColor, backgroundColor: color?.backgroundColor}` with rename `INBOX→Inbox, STARRED→Starred, SENT→Sent, DRAFT→Drafts, SH_SCHEDULED→Scheduled, SPAM→Spam, TRASH→Trash`. `users.labels.create` (cost 5): 409 → exists; 500 → refetch & match by name.
- **Microsoft**: `POST /~backend/v3/labels.resync` (retry ×4) → `results[0].value` = Graph mailFolders; `GET /~backend/v3/labels.recentChanges?historyToken=` (retry ×4; metric sample 50) polled for folder changes (`nextHistoryToken`); on token failure falls back to full folder list or `[{id:"INBOX"}]`. Categories from Graph master categories; a synthetic "Superhuman" category is appended if missing.
- After refresh: `LabelInternal.replaceAll(labels)`, update caches, `portal.broadcast(LABEL_CHANGE)` → page `LabelStore.loadAsync()` (`labelBackground.getAllAsync`, MS also `getProviderLabelMap`). Page requests refresh via `labelBackground.refreshAsync` (debounced `needsRefresh()`), e.g. when an auto label's provider label is missing. New labels created from the UI call `labelBackground.createLabelAsync(label)`.

### 5.3 Backend endpoints touched

| Endpoint | Method / body | Used by |
|---|---|---|
| `/~backend/v3/labels.resync` | POST, no body | MS folder list |
| `/~backend/v3/labels.recentChanges` | GET `?historyToken=` | MS incremental folder sync |
| `/~backend/v3/messages.modifyLabels` | POST `{messageId, labelsToAdd? / labelsToRemove?, lastTeamMessageId, lastSharedAt}` | Superhuman-side labels on shared threads (e.g. `SH_ARCHIVED` for shared drafts) |
| `/~backend/v3/drafts.modifyLabels` | POST `{threadId, draftId, addLabelIds, removeLabelIds}` | draft label sync (`Invalid drafts.modifyLabels request` on bad input) |
| `/~backend/v3/relabels.create` | POST `{relabelId, query, addLabelIds, removeLabelIds, actionType, includeThreadIds, excludeThreadIds, splits, labels, maxThreadTimestamp}` → `{relabelId}` | bulk select-all actions, Move-to-Important/Other for sender |
| `/~backend/v3/relabels.revert` | POST `{relabelId}` (404 ignored) | Undo bulk |
| `/~backend/v3/autoLabels.*`, `autoArchive.*`, `splitInboxes.modify` | — | other specs |

### 5.4 Settings / state keys

| Key | Meaning |
|---|---|
| `userSettings.unifiedInbox` | one Inbox vs Important/Other; decides `homeLabel()` |
| `userSettings.hasUsedMute` | show `Muted` in switcher |
| `settings["labelsLastUsed/{safeId}"]` | ISO timestamp, ranks palettes |
| `settings["draftSyncing/enabled"]` + flags | draft label sync |
| `viewState.tree.autoArchive.autoArchiveLabelProviderId` | which provider label is "Auto Archived" |
| `viewState.tree.autoLabels.byProviderId` | auto-label names/colours/visibility |
| `contentPane.labelSwitcherVisible`, `contentPane.labelSwitcherSource`, `leftPane.activePanel`, `leftPane.skipPanelEntranceAnimation` | switcher state |
| `listCounts` (`{[labelId]: {total, unread, isComplete}}`) | counts for switcher & folders |
| Flags: `external-gmail-label-colors`, `external-pinned-folder-nav`, `external-threadlist-right-click-menu`, `external-draft-label-syncing-gmail`, `internal-draft-category-syncing-for-outlook`, `external-origin-snow` | |

---

## 6. Strings (exact)

**Switcher**: `Inbox`, `Important `, ` • `, ` Other`, `Auto Labels`, `Load More`, `Show more`, `Show less`, `Switch account` (a11y), `To go to {name} instantly, hit` + keys + ` then`, `Auto Label Settings` (a11y, Folder settings), hamburger: `Switch folders` (a11y), `Show folders` / `Hide folders` / `Folders` (tooltip), shortcuts pane: `Open Label Menu` / `Open Folder Menu`, `Go to Label …` / `Go to Folder …`, `Go to Junk Email`, `Go to Deleted Items`; thread-list empty state `This folder is not available offline.` (JS 358767).

**Palettes**: `Add or Remove label`, `Add label`, `Move to …`, `Move to Important`, `Move to Other`, `Mark Spam`, `Create label “{q}”`, `Create folder “{q}”`, `Move conversation to {X}`, `Move all conversations from {addr} to {X}` (NBSP before `{X}`), `Mark Spam, and block {addr}`.

**Dialogs**: `Create Label` / `Would you like to create the label "{name}"?` / `Create`; `Create Folder` / `Would you like to create the folder "{name}"?` / `Create`; `Move {sender|domain} to {Other|Important}` / `Move all messages, including any future messages, from {addr}?` / `Move` / `Cancel`.

**Toasts**: `Marked as Done.`, (demo only) `Unsubscribed, and Trashed all from events@foundersummit.io.`, `Marked as done, draft discarded.`, `Marked as done, drafts discarded.`, `Marked not Done.`, `Already marked as Done.`, `Already marked not Done.`, `Removed from label.`, `Removed from {name}.`, `Removed from label {name}.`, `Removed all labels.`, `Removed all labels and marked as Done.`, `Added to label {name}.`, `Moved to {name}.`, `Moved and Marked Done.`, `Moved.`, `Reminder removed and moved to {name}.`, `Moved to Trash.`, `Moved to Inbox.`, `Draft discarded.`, `Drafts discarded.`, `Snippet discarded.`, `Snippets discarded.`, `Marked as Spam.`, `Marked as Not Spam.`, `Marked as Junk.`, `Marked as Not Junk.`, `Starred.`, `Unstarred.`, `Flagged.`, `Unflagged.`, `Moving to Important: {addr}.`, `Moving to Other: {addr}.`; undo button `Undo` (key z).

**Bulk status**: `Marking as Done.`, `Marking not Done.`, `Adding to label {name}.`, `Removing from label {name}.` / bare `Removing from label.` (no provider label on the current list, JS 278857), `Moving to {name}.`, `Moving and Marking Done.`, `Moving.`, `Moving to Trash.`, `Moving to Inbox.`, `Marking as Spam.`, `Marking as Not Spam.`, `Marking as Junk.`, `Marking as Not Junk.`

**Errors**: `Sorry! Failed to add label.`, `Sorry! Failed to remove from label.`, `Sorry! Failed to remove labels.`, `Sorry! Failed to undo add label.`, `Sorry! Failed to undo remove from label.`, `Sorry! Failed to undo remove labels.`, `Sorry! Failed to move conversation.`, `Sorry! Failed to move to Archive.`, `Sorry! Failed to move to Trash.`, `Sorry! Failed to move to Inbox.`, `Sorry! Failed to mark as Done.`, `Sorry! Failed to mark not Done.`, `Sorry! Failed to mark as Spam.`, `Sorry! Failed to mark as Not Spam.`, `Sorry! Failed to star.`, `Sorry! Failed to unstar.`, `Sorry! Failed to create label.`, `Sorry! Failed to create folder.`, `Label name cannot be empty.`, `Folder name cannot be empty.`, `Your Outlook category list is full. Delete unused categories in Outlook, then try again.`, `You cannot remove all labels on conversations that have not loaded. Please clear your selection and try again.`, `Label not found`, `No label add or removes specified`, `Tried to add multiple inbox/spam/trash labels`, `Could not find default label` (Move-to-Important/Other palette when `SH_IMPORTANT`/`SH_OTHER` is missing, JS 352294), `No Microsoft messages found to move to Important/Other` (JS 278472), `Expected metadata for undo trash` (JS 287630), `Create label failed.{body}` (BG 260050) (bugsnag/throws).

**Hints**: `Next time, hit [G] then [X] to go to {Folder} instantly!`, `Next time, hit [⌘][K] and enter the label to go there faster!`, `Want to move this conversation to another folder? Hit [V] to move!` (hint `MOVE`, shown for `l`/`shift+y` on Outlook), `You cannot remove all labels on conversations that have not loaded. Please clear your selection and try again.` (hint `BULK_ACTION_REMOVE_LABELS`), `Next time, hit [E] to Mark Done instantly!`, `Next time, hit [shift][E] to Mark not Done!`, `This conversation cannot move as it matches both this Split Inbox and {Inbox|Important|Other}.`, `Go to Important`, `Go to Other`.

**Chips**: `external`, `Junk`, tooltip `Shared conversation`, tooltip `Conversation has external participants.`; message banner `This message was moved to Trash.`

**Commands / menu**: `Label`, `Remove from Label`, `Remove all Labels`, `Move`, `Mark Done`, `Mark not Done`, `Trash`, `Remove from Trash`, `Delete`, `Remove from Deleted Items`, `Mark Spam`, `Mark not Spam`, `Mark Junk`, `Mark not Junk`, `Mark as Spam`, `Mark as Junk Email`, `Star`, `Unstar`, `Flag`, `Unflag`, `Move to Important`, `Move to Other`, `Move to Label`, `Move to Folder`, `Change Label`, `go to {name}`, `(folder)`, `(label)`, `Mark done`, `Mark not done`, `Remind me`, `Reply`, `Reply all`, `Forward`, `Mark read`, `Mark unread`, `Remove from trash`, `Thread actions`, `Add or Remove Label`, `Remove Label`, `Remove Label, Next`, `Remove Label, Previous`, `Remove All Labels`, `Move to Archive, Next`, `Move to Archive, Previous`.

---

## 7. Implementation notes for Ultrahuman

1. **Model first.** Implement `LabelStore` exactly as §4.1 (list/byId/bySlug/byName, built-in slug aliases, `homeLabel`, `isUserLabel`, the three `labelsFor*` filters, hashed colours). Keep `SH_*` virtual labels out of Gmail API calls; they are derived list ids (§4.3) computed client-side per thread and persisted in `list_ids`.
2. **Done = not in INBOX.** Mark Done only removes `INBOX` (Gmail). "Remove from label" in the inbox is the same operation and must produce `Marked as Done.`; in a user label it removes that label only. Never remove `DRAFT`/`SENT`.
3. **Trash/Spam are exclusive with INBOX** and with each other (§4.9 table). Un-trash/un-spam restores `INBOX`, not the previous labels.
4. **Chip colouring** is CSS-class driven: generate `background-{x}`/`text-{x}` rule sets from §3.7 for the 11 named colours, 25 presets and the 119 Gmail hexes; set the two custom properties and let `.ThreadLabel` consume them. For unknown hex values fall back to inline `background-color` (legacy behaviour) **(clone decision)**.
5. **Switcher indexing** must be contiguous (`#label-switcher-item-{i}`) across sections because paging/highlight use `document.querySelector` and `elementFromPoint`. Replicate the hidden→visible label `visibility` trick (labels invisible until panel transform finishes) and the 100-item truncation.
6. **Highlight bar** is a single absolutely positioned 4px element scaled with `transform` to the row rect (`fastMoveTo(index, {preventAnimation})`); the account row uses a second instance so the two can animate independently.
7. **Palettes** reuse the generic Command component: supply `prompt`, `suggestions[{id,title,inUse,keyCode,action}]`, optional `footer`. Scoring/ordering as §4.10–4.11 (keep the odd descending `[SH_OTHER, SH_IMPORTANT, SH_ARCHIVED, TRASH, SPAM]` order to stay 1:1).
8. **Undo** every mutation with a `z`-key toast action; keep the undo state (`matcher`, `isThreadPaneView`, `highlightedThreadId`, per-thread removed/added ids, discarded auto-draft ids) so undo can restore highlight and re-add labels.
9. **Counts**: hide ≥1000; append `+` when `isComplete` is false; animate count width (`--charSize` 8px) and the fade on value change.
10. Outlook support can be deferred; if implemented, folders are moves (message-level `source→destination`) and Important/Other map to `inferenceClassification`.

---

## 8. Open questions

Resolved in review (see §Review log): hint copy for `MOVE` / `BULK_ACTION_REMOVE_LABELS` (JS 206588–206591); legacy fg for the remaining named colours (§3.7 — only the 8 hashed colours have the `rgb(39,41,45)` fallback); dark-mode behaviour for distinct Gmail hexes (§3.7 cascade table); the `labels` table migration (§5.1); Folder font inheritance (§3.5); the `←` key / hamburger / `g l` openers (§4.7, §4.8); the full `preset0…24` table (§3.7).

Still open:

1. `.Folder-name.Split-inbox-{type}` modifier classes (`Split-inbox-shared` JS 354880, `` `Split-inbox-${type}` `` JS 358924) are emitted by the Folder component but `web_style.page.css` contains **zero** `Split-inbox-` rules (confirmed) — they are test/analytics hooks or dead styling; nothing to clone visually. What `type` values exist is a Split-Inbox-spec question.
2. Whether the `ThreadList-folder-tooltip-description` `-webkit-line-clamp: 3` ever triggers for Split-Inbox descriptions longer than three lines (copy source lives in the Split Inbox spec).
3. Exact runtime value of `--native-tabbar-height` (Electron tab bar) is defined by the Electron shell, not this bundle.

---

## Review log

Reviewer pass against build `38dcdc18d91b0a52a609` (CSS `web_style.page.css`, JS `web_…page.js`, BG, SQL worker). Method: `grep -n` → `sed -n` windows; the Gmail hex table was diffed programmatically (119 hexes in CSS vs 119 in spec, 0 mismatches).

**Claims checked (42)** — all confirmed unless listed under corrections: `.LabelSwitcher` geometry/transition/clip-path/shadow (185503–185560); `.LabelSwitcher-scroll` 76/78px; `.LabelSwitcher-layer`; `.LabelSwitcher-item` 48px/16px/3.5rem/2rem + pinned 20/24 + AutoLabelsEnabled 36/10; `.LabelSwitcher-item-label` 12px bold 16px + visibility trick; `.LabelSwitcher-nested`; `.LabelSwitcher-count` translateX(75px)/−8px + fade 200ms; `.LabelSwitcher-shortcut`; `.LabelSwitcher-disclosure`; `.LabelSwitcher-divider` #ededed/#5f6165; divider-container padding; account gradient; `.user-account-icon` + all 12 account border colours (legacy + Origin); `.placeholder-icon-wrapper`; auto-labels header gradient `303.01deg #a87de8 −22.04% → #5cc3fa 108.91%`; `.LabelSwitcherHighlight` 4px / 256ms / ::before 3px #aeb1dd; `.Key.Key-labelSwitcher` #abb7c5/#555b64; pinned clamp() width; inbox-zero variant colours; `.Folder-container` margins + `.Folder--hidden` transitions; `.Folder-name` colour states + emoji regex `/^\p{Extended_Pictographic}+$/u`; `.Folder-count` `--charSize: 8px` widths; `.Folder-bullet`; `.Folder-settings`; `.ThreadLabel` type/box; `.ThreadLabel-remove-icon` right 4px / 8px svg; `.ThreadLabel--disabled`; selected-row chip colours; `.ThreadListItem .ThreadLabel-clickable` 36px; `.ThreadPane-header-labels` 21px/32px; `.Command-item-tick` 14×11; 11 named-colour legacy hex values and Origin tokens; `INBOX_COUNTS = 1000`; `SYSTEM_LABELS` order; `labelsForMoveTo/Add/GoTo` exclusion lists; `slugifyLabelName` regex; hash palette; `getSafeLabelIdForLastUsed` regex; reserved words list; `Create label “…”` (U+201C/D); `labelsLastUsed/{id}`; palette scoring 3/2/1 (+3); Move palette key hints #/!/E and its tie-break array `cR.soi = [SH_OTHER, SH_IMPORTANT, SH_ARCHIVED, TRASH, SPAM]` (JS 127401); thread-list key bindings `e shift+e y ] [ ! # del \ alt+3 s shift+y` and region list; switcher key bindings; hint map (E Done … # Trash); all Done/Remove/RemoveAll/Move/Trash/Spam toasts quoted in §4.9; create-label/folder dialog copy; `Move all messages, including any future messages, from …?`; command aliases; BG rename map + `labelListVisibility:"labelHide"`; `ToggleLabelSwitcherAction` sources.

**Corrections made (6)**
1. §3.7 named colours: "legacy fg `rgb(39,41,45)`" was mis-attributed. Legacy snow/carbon chips don't read `--label-foreground-color`; text is `#fff` / `#27292d`. The `rgb(39,41,45)` comes from a `:root`/`:host`/legacy-origin-dark fallback block that exists only for the 8 hashed colours — `watermelon`, `sea`, `external` have none (the spec's "assumed identical" was wrong).
2. §3.7 Gmail hex: "legacy fg = #fff" is only true for snow (carbon = `#27292d`); the Origin cascade was under-specified — `text-X` alone maps to the `A` token, inversion only happens for `background-X.text-X` in dark, and the grey exception covers `bdbdbd` and `999999` as well as `94c6c9` (incl. the `.Theme-light div` override to steel-10/steel-90, which makes the `999999 = steel-40/steel-100` row dead when text==bg).
3. §4.7 keyboard: `ctrl+alt+k/p/j/n` → the literal tokens are `ctralt+…` (custom token → `ctrl` on macOS, `alt` elsewhere).
4. §2.1: the `then` key chip is also rendered with `labelSwitcher:true` (spec showed it without) and carries `.Key-sequence-divider`.
5. §3.5: Folder font inheritance de-unconfirmed — folders live inside `.ThreadList-header-label` (16px / normal / 24px).
6. §3.1: `body.isAiDisclaimerBannerVisible` offset was described only for desktop; the web rule (`top: 32px`) and `@media print { display:none }` were missing.

**Gaps filled**
- CSS: `.Key.Key-sequence-divider.Key-labelSwitcher` (transparent, subdued text); inbox-zero `.Key-inner` / `.Key-sequence-divider` / auto-labels icon rules; `.LeftPane-stacked-panels …` and `.MainContainer.isInboxZero .LabelSwitcher-pinned` rules; `.LabelSwitcher .isInboxZero.Left-Pane-visible`; `ThreadList-folder-tooltip-description` line-clamp + `~.KeyCode .KeyCode-text` colours; full `preset0…24` table (Origin family + legacy hex); Gmail-hex cascade table; `--label-background-subdued-color` / `--label-background-icon-color` noted as Auto-Label-only.
- Behaviour: hamburger opener (`ThreadListView-hamburger-menu`, `source:"click_hamburger"`, a11y `Switch folders`, tooltip `Show folders`/`Hide folders`/`Folders`); `right_key` close source; pin/unpin source lists and Ask-AI panel hand-off inside `ToggleLabelSwitcherAction`; `g l` / `g f` → command palette prefilled `go to `; shortcuts-pane rows (`Open Label Menu`/`Open Folder Menu` ←, `Go to Label …`/`Go to Folder …`, MS `Go to Junk Email`/`Go to Deleted Items`, `Go to Muted` hidden on MS).
- Strings: hint `MOVE` copy; bare `Removing from label.`; errors `Could not find default label`, `No Microsoft messages found to move to Important/Other`, `Expected metadata for undo trash`, `Create label failed.{body}`; demo-account trash toast; `This folder is not available offline.`
- Class audit: every `LabelSwitcher*`, `Folder*`, `ThreadLabel*`, `Key-labelSwitcher`, `ThreadPane-header-labels`, `ThreadList-folder-tooltip-description`, `LeftPane-pinned-folder` class in `index/css_classes.txt` is now covered. `LabelSwitch`, `LabelSwitch-label`, `LabelSwitch-toggleOption` are a name collision — an `AutocorrectSettings` toggle (CSS 169084, JS 373348), not this subsystem. `background-*`/`text-*`/`preset*` colour classes are not in the index (generated selectors) but are documented in §3.7. `Remove Reminder & Move to Inbox` (JS 352400) belongs to the Reminder palette, not Move.

**Remaining open questions** — see §8 (3 items: `Split-inbox-{type}` Folder modifier CSS, tooltip line-clamp behaviour, `--native-tabbar-height` value).
