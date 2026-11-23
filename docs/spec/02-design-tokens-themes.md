# 02 — Design Tokens & Themes

Source of truth: `pretty/web_style.page.css` (228,104 lines), `pretty/web_38dcdc18d91b0a52a609.page.js`, `pretty/electron_main.js`, `pretty/electron_index.js`, `web/fonts/fontfaces.json`. Build 38dcdc18d91b0a52a609 (2026-11-20).

Companion machine-readable artifacts (same directory):

| File | Contents |
|---|---|
| `tokens.json` | `{ "_meta", "themes": { "<bucket> (<selector>)": { "--var": "value" } }, "font_stacks", "fonts": [...] }` — 34 buckets, every custom property from every theme root (Origin light/dark, mail palette, Classic/legacy, calendar ×2, labels ×4, AI gradients, GDS secondary system). |
| `tokens.css` | 5,303 lines, 25 blocks. The original variable blocks reproduced **verbatim**, in source order, with `/* ===== title (web_style.page.css Lstart-Lend) ===== */` headers (every block re-diffed against its cited window during review: byte-identical). Drop into the clone as the first stylesheet. |

Line references below (`L1234`) point into `pretty/web_style.page.css` unless another file is named.

---

## 1. Purpose & scope

Superhuman ships **two visual generations** that coexist in one stylesheet and are selected by `<body>` classes:

| Generation | Setting values | Body classes | How colours are expressed |
|---|---|---|---|
| **Classic** ("Snow" light / "Carbon" dark) | `snow`, `carbon`, `auto` | `.Theme-snow` or `.Theme-carbon` | Literal colours per rule (`rgba(0,0,0,.9)`, `#27292d`, `#aeb1dd` …), dark variants in `@media screen { .Theme-carbon … }` blocks |
| **Superhuman** (Origin design system; light / dark) | `light`, `dark`, `origin-auto` | `.Theme-light.Theme-snow` or `.Theme-dark.Theme-carbon` + `data-origin-mode` | `var(--origin-*)` custom properties; a few hundred semantic tokens over ~130 primitives |

The clone (Ultrahuman) should implement the **Superhuman/Origin generation as primary** (it is the current default UI and is entirely token-driven) and treat Classic as optional. This document enumerates: every custom property family and its per-theme values, the body-class/data-attribute contract, typography (fonts, stacks, scale), spacing/radius/elevation/motion scales, focus/selection/scrollbar conventions, and the theme-switching behaviour (settings model, storage, OS matching, command palette, settings dialog, Electron window colour).

Out of scope: per-component visual specs (those documents reference the tokens here), the Grammarly "GDS" sub-system used only inside the embedded *Superhuman Go* assistant (summarised in §3.14 and fully captured in `tokens.json`).

---

## 2. Component / DOM tree & class names

### 2.1 Theme roots (the contract every stylesheet rule depends on)

```
html.isDesktop|isBrowser[.isElectronNativeWithoutBackdrop][.Theme-… (rare, PublicThread)]
└─ body[data-origin-theme="superhuman"][data-origin-mode="light"|"dark"]
        .Theme-<computed> [+ companion class]  [.griddy] [.hide-tooltip] [.isAiDisclaimerBannerVisible]
   ├─ … app tree (every component) …
   ├─ div[data-origin-theme][data-origin-mode]   ← Origin <ThemeProvider> scopes (popovers, toasts, tooltips force mode="dark")
   └─ .origin-menu-dropdown[data-origin-theme][data-origin-mode] / .origin-popover-content / .origin-toast / .origin-tooltip-content
```

Body class matrix produced by `Main.updateTheme()` (page.js L431279–431296):

| Setting (`account.settings.theme`) | Computed theme | `body` classes | `data-origin-mode` |
|---|---|---|---|
| `snow` | `snow` | `Theme-snow` | `light` |
| `carbon` | `carbon` | `Theme-carbon` | `dark` |
| `auto` | `snow`/`carbon` via `matchMedia('(prefers-color-scheme: dark)')` | as above | as above |
| `light` | `light` | `Theme-light Theme-snow` | `light` |
| `dark` | `dark` | `Theme-dark Theme-carbon` | `dark` |
| `origin-auto` | `light`/`dark` via matchMedia | as above | as above |
| flag `ORIGIN_SNOW` + `snow` | `snow` | `Theme-legacy-origin Theme-light` | `light` |
| flag `ORIGIN_SNOW` + `carbon` | `carbon` | `Theme-dark Theme-legacy-origin` | `dark` |

Consequences for selectors (all appear in the CSS):

| Selector idiom | Meaning |
|---|---|
| `.Theme-light X`, `.Theme-dark X` | Superhuman generation only (Origin tokens) |
| `.Theme-snow:not(.Theme-light) X`, `.Theme-carbon:not(.Theme-dark) X` | Classic generation only |
| `@media screen { .Theme-carbon X {…} }` | Dark override shared by Classic Carbon **and** Superhuman Dark (because Dark adds `.Theme-carbon`) |
| `.Theme-dark:not(.Theme-legacy-origin) X` / `.Theme-light:not(.Theme-legacy-origin) X` | Superhuman generation excluding the flagged legacy bridge; this is the selector that swaps the UI font to SuperMailSans |
| `.Theme-legacy-origin.Theme-dark` / `.Theme-light` (L8233, L9100) | Classic colours re-expressed as `--origin-*` values so Origin-built components look Classic |
| `[data-origin-theme=superhuman][data-origin-mode=dark]` | Origin semantic colour block (also on `:root`/`:host`) |
| `body[data-origin-theme=superhuman]:not(.Theme-legacy-origin)` | `--origin-radius-small: 4px !important` (L8038) |
| `.ForceSnowTheme` | Forces light rendering of a subtree inside Carbon (contact pickers, avatar stacks) |
| `.isInboxZero` | Inbox-zero background image mode; hard-codes white text/icons (361 rules) |

Other `<body>`/`<html>` modifier classes that interact with theming:

| Class | Role |
|---|---|
| `body.griddy` | Developer baseline grid (`BaselineVisualizer`, page.js L310878; toggled by `ctralt+g` / `Developer: Baseline Grid`, persisted in `localStorage.developerBaselineGrid`). CSS overlays such as `body.griddy .Key { background: rgba(0,0,0,0) !important }` (L15379), `body.griddy .Tooltip-inner`, `.MessageBar`, `.rdp-root`, `.Overlay-backdrop`, `.ContactSelectorList`, `.CalendarCreateEventRepeat` (`body.griddy.Theme-dark` variant L24535) |
| `body.hide-tooltip` | `body.hide-tooltip .Tooltip { display: none }` (L17043); added while a hint tooltip is suppressed (page.js L304287), removed on L205621/L304289 |
| `body.isAiDisclaimerBannerVisible` | toggled by `Main._syncAiDisclaimerBannerBodyClass` (flag `AI_DISCLAIMER_BANNER`) |
| `html.hasPoppedOutDraft` | shrinks the root `font-size` ladder (see §3.1) |
| `html:has(.PublicThread)` | `height: 100dvh` (L27658) |

### 2.2 Theme settings UI (`ThemeSettings` component, page.js L385106; `render()` L385260 chooses `_renderNewThemePicker()` when flag `ORIGIN_COLORS` is on, else `_renderOldThemePicker()` L385129)

```
.ThemePicker                              (section header "Theme", rendered inside settings section wrapper qE)
├─ .ThemePicker-column
│  ├─ h2 "Appearance"
│  └─ div
│     ├─ label.ThemePicker-Label[.classic] > input[type=radio][name=appearance][value=auto]  + icon(Moon/system) + span "Match System"
│     ├─ label.ThemePicker-Label[.classic] > input[value=light] + icon + span "Light"
│     └─ label.ThemePicker-Label[.classic] > input[value=dark]  + icon + span "Dark"
└─ .ThemePicker-column
   ├─ h2 "Style"
   └─ div
      ├─ label.ThemePicker-Label.superhuman > input[name=style][value=superhuman] + .ThemePicker-superhuman-icon + span "Superhuman"
      └─ label.ThemePicker-Label.classic    > input[name=style][value=classic]    + .ThemePicker-classic-icon (svg 12×16) + span "Classic"
```

Legacy picker (`_renderOldThemePicker`, still in bundle): `.Theme-subheader.Dialog-subheader` > three `label.Theme-Label` with `input.Dialog-radio-button[name=theme]` values `snow` ("Snow"), `carbon` ("Carbon"), `auto` ("Match macOS|Windows|operating system"), then `.Theme-footer.Dialog-footer > span` "The Carbon theme can help reduce eyestrain and is best used in low light conditions."

### 2.3 Native tab bar (Electron, `electron_index.js` L1931 / L9498)

`.App.{snow|carbon|light|dark|zero|originZero}` > `.TabBar` > `.Tabs[.Tabs-Windows]` > `.Tabs-item[.Tabs-tab-active][.Tabs-tab-blurred]` > `svg.Account-color-indicator.<colour>` + `.Tabs-tab-title` + `.Tabs-tab-calendar-day`.

---

## 3. Visual spec tables

### 3.1 Root sizing & base resets (L14820–14860, L27647)

| Rule | Value |
|---|---|
| `* { margin:0; padding:0; box-sizing:border-box; outline:none; text-decoration:none }` | global reset |
| `html { line-height:0; overflow:hidden; user-select:none; cursor:default }` | app is non-selectable by default; opt in with `.isSelectable { user-select:text; cursor:text }` |
| `html { font-size: 18px; height: 100vh }` then `@media(max-width: 9999px) html { font-size: 18px }` · `≤1680px → 17px` · `≤1440px → 15px` · `≤1280px → 13.5px` · `≤1152px → 12px` · `≤1024px → 10px` (L27647–27705); `html.hasPoppedOutDraft` → 13 / 11 / 10 / 10px at ≤1680 / 1440 / 1280 / 1152 | **root rem is responsive** — 18px only on viewports wider than 1680px (so `.875rem` = 15.75px there but 13.1px at 1440px). Origin tokens do *not* use rem; they use `--origin-rem: 16` in `calc()`. Companion rules: `.isElectronNativeWithoutBackdrop body { position:absolute; height: calc(100vh - var(--native-tabbar-height)); width:100vw }` (L27662). |
| `html.isElectronNativeWithoutBackdrop { margin-top: var(--native-tabbar-height); height: calc(100vh - var(--native-tabbar-height)) }` | `--native-tabbar-height` is set at runtime: `Math.round(41 / zoomFactor) + "px"` (page.js L200562; `DEFAULT_NATIVE_TAB_BAR_HEIGHT: 41`, electron_main.js `TAB_BAR_HEIGHT = 41`). The CSS literal `$default-native-tab-bar-height` is an unreplaced SCSS variable — treat as 41px. |
| `:where(html.isDesktop, html.isBrowser) body { background: var(--origin-color-background-base-default) }` | window background |
| `html.isDesktop:not(.isElectronNativeWithoutBackdrop) { background: none }` | Electron paints the colour natively |
| `:root { color: unset }` (L7808), `:root, body[data-origin-mode] { color: initial }` | |
| `.truncate { min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis }` | utility |
| `@media print { * { transition:none !important; overflow:visible !important; box-shadow:none !important } }` | |

### 3.2 Origin primitive palette (`:root,:host,[data-origin-theme=superhuman][data-origin-mode=*]`, L1557 / L1953 — identical in both modes)

Steps: 0 (lightest) → 100 (darkest). Neutral has extra 5/15/85/95 steps.

| Hue | 0 | 10 | 20 | 30 | 40 | 60 | 80 | 90 | 100 |
|---|---|---|---|---|---|---|---|---|---|
| `--origin-neutral-*` | #fcfaf7 | #f2f0eb | #dedbd5 | #bfbcb6 | #8d8a86 | #73716d | #474543 | #292827 | #141413 |
| neutral extras | 5 #f7f6f2 · 15 #e8e5df · 85 #383735 · 95 #1f1e1d | | | | | | | | |
| `--origin-purple-*` (brand) | #f7f5ff | #e8e0ff | #d4c7ff | #bea1f5 | #9e7be0 | #714cb6 | #533192 | #3f256f | #281647 |
| purple extra | 50 #8861ca | | | | | | | | |
| `--origin-blue-*` | #eff8fd | #daedfb | #bbdff7 | #8dcaf2 | #4198d2 | #1173a8 | #0c5683 | #0a476d | #16293d |
| `--origin-green-*` | #f4fdfa | #d5f7eb | #98ebcd | #3ac7a1 | #26a28b | #148072 | #005c54 | #0c4243 | #17261f |
| `--origin-red-*` | #fff0f0 | #fedbdb | #ffa8aa | #ff565e | #f72a42 | #cd0037 | #9f182d | #860628 | #5b051c |
| `--origin-yellow-*` | #fff8da | #fef1bb | #fcdf83 | #f9d255 | #f5c428 | #dfad0d | #ae880d | #7f640b | #664d02 |
| `--origin-orange-*` | #fff3e1 | #ffe9c9 | #fdc298 | #ff9d56 | #f18333 | #c25000 | #a64500 | #812d00 | #611a00 |
| `--origin-mulberry-*` | #fff2fa | #ffdcf3 | #f6aadd | #da7cb4 | #bf6193 | #8d3d62 | #792d4b | #602639 | #421d24 |
| `--origin-gold-pro-*` | #fff6e0 | #ffebb8 | #ffdc85 | #ffbf47 | #ffa10a | #e57300 | #bd5200 | #7a3500 | #1a0b00 |
| `--origin-purple-enterprise-*` | — | #ddd9f9 | #cac3f7 | — | — | #5e47e5 | #3d27c0 | #1b0d6f | — |
| singletons | `--origin-white-0 #ffffff` · `--origin-transparent-0 rgba(255,255,255,0)` · `--origin-lightgreen-0 #00e0ac` · `--origin-yellowgreen-0 #d5ff00` · `--origin-green-grammarly-0 #027e6f` · `--origin-orange-coda-0 #ee5a29` | | | | | | | | |

### 3.3 Origin semantic colour tokens — effective values on `<body>` (base block L1557/L1953 + theme override L8092/L8043)

Alpha-hex suffixes are 8-digit (`#1414130f` = 6% black). "(ovr)" = value comes from the `.Theme-light/.Theme-dark[data-origin-theme=superhuman] [data-origin-mode]` override block and only exists there.

| Token (`--origin-color-…`) | Light | Dark |
|---|---|---|
| **Background** | | |
| background-base-default | #ffffff | #292827 |
| background-base-subdued | #fcfaf7 | #1f1e1d |
| background-base-inverse | #292827 | #ffffff |
| background-base-transparent | rgba(255,255,255,0) | rgba(20,20,19,0) |
| background-base-accent (ovr) | #fcfaf7 (neutral-0) | #1f1e1d (neutral-95) |
| background-elevated-default (ovr) | #ffffff | #383735 (neutral-85) |
| background-elevated-subdued (ovr) | #ffffff | #1f1e1d |
| background-elevated-accent (ovr) | #f2f0eb | #73716d |
| background-brand-default | #714cb6 | #bea1f5 |
| background-brand-subdued (ovr) | #f7f5ff (purple-0) | #474543 (neutral-80) |
| background-dark-default (ovr) | #1f1e1d | #383735 |
| background-key-default / -active (ovr) | #73716d / #292827 | #73716d / #292827 |
| background-comment-chin (ovr) | #f7f5ff | #474543 |
| background-calendar-today (ovr) | #e8e5df | #383735 |
| background-neutral-default / -subdued | #73716d / #bfbcb6 | #f2f0eb / #bfbcb6 |
| background-overlay-default | #47454399 | #47454399 |
| background-business-default / -subdued | #f2f0eb / #fcfaf7 | same |
| background-edu-default = enterprise-default | #1b0d6f | #ffffff |
| **Text** | | |
| text-base-default | #141413 | #ffffff |
| text-base-subdued | #73716d | #bfbcb6 |
| text-base-accent (ovr) | #797672 | #9f9c99 |
| text-base-inverse | #ffffff | #141413 |
| text-light-default / text-light-subdued (ovr) | #ffffff / #dedbd5 | same |
| text-dark-default / text-dark-subdued (ovr) | #141413 / #73716d | same |
| text-brand-default | #714cb6 | #bea1f5 |
| text-critical-default | #cd0037 | #ffa8aa (ovr; base #ff565e) |
| text-success-default | #005c54 | #3ac7a1 |
| text-warning-default | #7a3500 | #ffbf47 |
| text-activated-default | #533192 | #e8e0ff |
| text-addition-default / text-deletion-default | #714cb6 / #cd0037 | #bea1f5 / #ff565e |
| text-selected-default / -active | #141413 | #ffffff |
| text-selection-default (`::selection`) | #4198d233 | #4198d266 |
| text-premium-default / text-pro-default | #7a3500 / #141413 | same |
| text-edu-default = text-enterprise-default | #ffffff | #1b0d6f |
| **Link** | | |
| link-text-primary = link-border-primary (ovr) | #4198d2 (blue-40) | #8dcaf2 (blue-30) |
| link-text-secondary = link-border-secondary | #141413 | #ffffff |
| **Border** | | |
| border-base-default (ovr) | #dedbd5 (neutral-20) | #474543 (neutral-80) |
| border-base-subdued | #dedbd5 | #474543 |
| border-base-muted | #edebe5 | #383735 |
| border-base-active (ovr) | = border-brand-default → #714cb6 | → #bea1f5 |
| border-base-inverse | #ffffff | #141413 |
| border-focus-default (ovr) | #bfbcb6 (neutral-30) | #73716d (neutral-60) |
| border-selected-default / -active (ovr) | #8d8a86 / #141413 | #73716d / #ffffff |
| border-brand-default / -subdued | #714cb6 / #d4c7ff | #bea1f5 / #533192 |
| border-critical-default / -subdued | #cd0037 / #ffa8aa | #ffa8aa / #f72a42 (ovr) |
| border-success-default / -subdued | #148072 / #3ac7a1 | #3ac7a1 / #005c54 |
| border-warning-default / -subdued | #bd5200 / #ffdc85 | #ffbf47 / #bd5200 |
| border-elevated-default | rgba(255,255,255,0) | #73716d |
| border-dark-default (ovr) / border-dark-subdued | #474543 / #474543 | same |
| border-activated-default / -accent | #d4c7ff / #714cb6 | #714cb6 / #9e7be0 |
| border-deactivated-accent | #8d8a86 | #8d8a86 |
| border-premium-default / border-pro-default | #ffa10a | #ffa10a |
| border-interactive-default | #602639 | #f2f0eb |
| border-clarity-default / border-correctness-default | #4198d2 / #f00c00 | same |
| **Icon** | | |
| icon-base-default (ovr) | #8d8a86 (neutral-40) | #8d8a86 |
| icon-base-subdued (ovr) | #dedbd5 | #73716d |
| icon-base-hover (ovr) | #474543 | #dedbd5 |
| icon-base-inverse | #ffffff | #141413 |
| icon-light-default / -subdued (ovr) / -hover (ovr) | #ffffff / #bfbcb6 / #f2f0eb | same |
| icon-dark-default | #141413 | #141413 |
| icon-brand-default | #714cb6 | #bea1f5 |
| icon-critical-default / -inverse | #cd0037 / #ff565e | #ff565e / #cd0037 |
| icon-success-default | #005c54 | #3ac7a1 |
| icon-warning-default / -inverse | #c25000 / #ff9d56 | #ff9d56 / #c25000 |
| icon-selected-default | #141413 | #ffffff |
| icon-social-default / -hover (ovr) | #bfbcb6 / #73716d | #8d8a86 / #dedbd5 |
| icon-guest (ovr) | #1173a8 (mail-blue-60) | #bbdff7 (mail-blue-20) |
| icon-agent-default / -secondary | #421d24 / #d4c7ff | #fcfaf7 / #714cb6 |
| icon-rating-default | #792d4b | #f2f0eb |
| icon-premium-default / icon-pro-default | #7a3500 / #141413 | same |
| menu-icon-default / -hover | #73716d / #141413 | #bfbcb6 / #ffffff |
| **Fill (surfaces inside components)** | | |
| fill-base-default / -subdued / -accent / -inverse | #ffffff / #fcfaf7 / #f2f0eb / #292827 | #292827 / #1f1e1d / #474543 / #ffffff |
| fill-hover-default / -subdued | #f2f0eb / #f7f6f2 | #474543 / #383735 |
| fill-active-default | #f2f0eb | #474543 |
| fill-selected-default / -subdued | #f2f0eb / #f7f6f2 | #474543 / #383735 |
| fill-activated-default / -hover / -accent | #e8e0ff / #d4c7ff / #714cb6 | #533192 / #714cb6 / #9e7be0 |
| fill-deactivated-accent | #8d8a86 | #8d8a86 |
| fill-brand-default | #714cb6 | #d4c7ff |
| fill-critical-default / -subdued | #cd0037 / #fff0f0 | #ff565e / #5b051c |
| fill-success-default / -subdued | #005c54 / #f4fdfa | #3ac7a1 / #0c4243 |
| fill-warning-default / -subdued | #bd5200 / #fff6e0 | #ffbf47 / #7a3500 |
| fill-premium-default / -subdued | #ffbf47 / #fff6e0 | #ffbf47 / #ffdc85 |
| fill-pro-default / -subdued | #ffbf47 / #ffebb8 | #ffbf47 / #292827 |
| fill-light-default | #ffffff | #ffffff |
| fill-interactive-default | #602639 | #f2f0eb |
| fill-clarity-default / -subdued | #1173a8 / #eff8fd | #8dcaf2 / #0a476d |
| fill-correctness-default / -subdued | #cd0037 / #fedbdb | #ff565e / #5b051c |
| transform-fill-hover | #f7f5ff | #14141380 |
| **Buttons** (`--origin-color-button-…`) | | |
| primary-fill-default / -hover / -active | #714cb6 / #533192 / #3f256f | #bea1f5 / #d4c7ff / #e8e0ff |
| primary-content-default | #ffffff | #141413 |
| primary-shortcut-border-default | #d4c7ff4d | #714cb666 |
| secondary-border-default | #dedbd5 | #474543 |
| secondary-content-default | #141413 | #ffffff |
| secondary-fill-default / -hover / -active | #ffffff00 / #f2f0eb / #dedbd5 | #ffffff00 / #474543 / #73716d |
| secondary-shortcut-border-default | #bfbcb6b3 | #73716d80 |
| tertiary-content-default (ovr) / -hover (ovr) / -states | #8d8a86 / #474543 / #141413 | #8d8a86 / #dedbd5 / #ffffff |
| tertiary-fill-default / -hover / -active | transparent / #f2f0eb / #dedbd5 | transparent / #474543 / #73716d |
| subdued-content-default / -states | #73716d / #141413 | #bfbcb6 / #ffffff |
| subdued-fill-hover / -active | #f2f0eb / #dedbd5 | #474543 / #73716d |
| ghost-content-default / -states | #714cb6 / #533192 | #d4c7ff / #bea1f5 |
| ghost-fill-default / -hover / -active | #ffffff00 / #f7f5ff / #e8e0ff | #ffffff00 / #3f256fb3 / #3f256fe6 |
| ghost-shortcut-border-default | #714cb64d | #714cb666 |
| ghost-critical-content-default / -states | #cd0037 / #9f182d | #ff565e / #ffa8aa |
| ghost-critical-fill-hover / -active | #fff0f0 / #fedbdb | #cd003740 / #cd003766 |
| critical-fill-default / -hover / -active | #cd0037 / #9f182d / #860628 | #ff565e / #ffa8aa / #fedbdb |
| critical-content-default | #ffffff | #141413 |
| premium-fill-default / -hover / -active · content | #ffbf47 / #ffdc85 / #ffebb8 · #7a3500 | same |
| pro-fill-default / pro-fill-states · content-default / -hover / -active | #ffbf47 / #292827 · #141413 / #ffbf47 / #dedbd5 | same |
| enterprise-fill-default / -hover / -active · content | #1b0d6f / #3d27c0 / #5e47e5 · #ffffff | #ffffff / #cac3f7 / #ddd9f9 · #1b0d6f |
| **Select / actions / tooltip / misc** | | |
| select-fill-default (ovr) / select-content-default (ovr) | #daedfb / #8d8a86 | #1173a8 / #ffffff |
| select-fill-hover · select-border-inner | #4198d2 · #bfbcb6 | #1173a8 · #4f5151 |
| select-text-default / -inverse · select-icon-default / -inverse | #141413 / #ffffff · #141413 / #ffffff | #ffffff / #ffffff · #f2f0eb / #f2f0eb |
| actions-done-default / -hover (ovr) | #9e7be0 / #714cb6 | same |
| actions-unread (ovr) | #8dcaf2 | #8dcaf2 |
| actions-reminder-default / -hover (ovr) | #bf6193 / #8d3d62 | same |
| actions-star (ovr) | #f5c428 | #f5c428 |
| actions-offline (ovr) | #8dcaf2 | #8dcaf2 |
| actions-draft (ovr) | #26a28b | #3ac7a1 |
| actions-reject (ovr) | #f72a42 | #ffa8aa |
| tooltip-content-default / -subdued (ovr) | #ffffff / #bfbcb6 | same |
| tooltip-background-default / -subdued (ovr) | #383735 / #292827 | same (tooltips are always dark) |
| highlight-addition-default / -deletion-default | #714cb61a / #f72a421a | #714cb64d / #8606284d |
| highlight-critical / -noncritical / -pro | rgba(247,42,66,.2) / rgba(65,152,210,.2) / rgba(245,196,40,.2) | same |
| underline-critical / -noncritical / -pro / -pro-subdued | #f72a42 / #4198d2 / #ae880d / #f5c428 | same |
| skeleton-fill-default / skeleton-shimmer | #f2f0eb / #dedbd5 | #474543 / #73716d |
| vbar-anchor-default · vbar-line-default / -hover | #4198d2 · #dedbd5 / #bfbcb6 | #8dcaf2 · #73716d / #8d8a86 |
| tag-pro-background / -text / -icon | #141413 / #ffffff / #ffbf47 | #ffbf47 / #141413 / #141413 |
| tag-premium-background / -text / -icon | #ffbf47 / #7a3500 / #7a3500 | same |
| logo-superhuman-default / -primary · -secondary · -neutral · -light | #421d24 · #d4c7ff · #e8e5df · #fcfaf7 | #fcfaf7 · #d4c7ff · #383735 · #fcfaf7 |
| illustration-fill-default / -1 / -2 · stroke-default | #141413 / #f2f0eb / #ffffff · #141413 | #474543 / #bfbcb6 / #f2f0eb · #474543 |
| spot-illustration-fill-default / -inverse / -secondary · outline | #421d24 / #421d24 / #fcfaf7 · transparent | #1f1e1d / #fcfaf7 / #fcfaf7 · #fcfaf7 |
| elevation-base-low (colour) | #1414130f | #141413 |

Contrast ramps `--origin-color-{neutral,purple,blue,green,red,yellow,orange,mulberry}-contrast-{lowest,lower,low,high,higher,highest}` exist for both modes (used by `.origin-tag-*`: bg = contrast-low, text = contrast-highest; subdued bg = contrast-lower; outlined text = contrast-high). Light neutral ramp: lowest #fcfaf7, lower #f2f0eb, low #73716d, high #73716d, higher #474543, highest #292827. Dark: lowest #1f1e1d, lower #474543, low #73716d, high #bfbcb6, higher #bfbcb6, highest #fcfaf7. Full ramps in `tokens.json`.

### 3.4 Elevation tokens (L1940–1948 dark, L2336–2344 light)

| Token | Light | Dark |
|---|---|---|
| `--origin-elevation-base-low` | `0px 1px 4px 0px #1414130f` | `0px 1px 4px 0px #141413` |
| `--origin-elevation-base-medium` | `0px 2px 8px 0px #1414130f` | `0px 2px 8px 0px #141413` |
| `--origin-elevation-base-high` | `0px 4px 16px 0px #1414130f` | `0px 4px 16px 0px #141413` |
| `--origin-elevation-border-{low,medium,high}-default` | base shadow `, 0px 0px 0px 1px #73716d` | same ring #73716d |
| `--origin-elevation-border-{low,medium,high}-subdued` | base shadow `, 0px 0px 0px 1px #dedbd5` | `, 0px 0px 0px 1px #474543` |

Other shadows used verbatim by app components (counts in CSS): `0 3px 12px rgba(0,0,0,.2), 0 2px 4px rgba(0,0,0,.1)` (Classic popover, ×50; Carbon variant swaps rgba→hsla(0,0%,100%,…)), `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` (Classic focus glow, ×50), `0 2px 8px #aeb1dd`, `0 2px #aeb1dd` (underline), `0 0 0 .75px hsla(0,0%,100%,.2) inset` (Carbon hairline), `0 19px 45px 0 rgba(0,0,0,.3), 0 15px 25px 0 rgba(0,0,0,.1)` (dialog), `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)`, `0 0 2px rgba(20,20,19,.12), 0 6px 24px rgba(20,20,19,.12)`, `0 -1px 10px 0 rgba(0,0,0,.04), 0 3px 10px 0 rgba(0,0,0,.05), 0 12px 16px 0 rgba(0,0,0,.08)`, `0 0 10px 0 rgba(0,0,0,.1), 0 15px 20px 0 rgba(0,0,0,.04), 0 8px 20px 0 rgba(0,0,0,.1)`, `0 0 0 3px var(--origin-purple-30, #bea1f5)` (pulse ring), `0 -1px 0 0 rgba(0,0,0,.05)` (top hairline). Backdrop blurs seen: `blur(35px)` ×4, `blur(25px)`, `blur(21px)`, `blur(12.5px)`, `blur(8px)`, `blur(4px)`, `blur(2px)`.

### 3.5 Spacing, radius, blur, control sizes, z-index (L1423 primitives; L3213 semantic; L1151)

| Family | Values |
|---|---|
| `--origin-space-N` (N×4px) | 0:0 · quarter:1 · half:2 · 1:4 · 1-and-quarter:5 · 1-and-half:6 · 2:8 · 2-and-half:10 · 3:12 · 4:16 · 5:20 · 6:24 · 8:32 · 10:40 · 12:48 · 14:56 · 16:64 · 18:72 · 20:80 · 24:96 · 32:128 · 36:144 · 40:160 |
| `--origin-space-{x,y,stack,gap}-*` (semantic) | xxsmall 2 · xsmall 4 · small 6 · medium 8 · large 10 · xlarge 12 · xxlarge 16 · 3xlarge 20 · (x/y/stack) 4xlarge 24 · 5xlarge 32 · (x/y) 6xlarge 64 · y-3xsmall 1 |
| `--origin-space-shortcut-gap-{small,medium,large}` | 4 · 6 · 8 |
| `--origin-radius-N` | 0:0 · half:2 · 1:4 · 1-and-half:6 · 2:8 · 2-and-half:10 · 3:12 · 4:16 · 5:20 · 6:24 · 8:32 · 10:40 · 12:48 · 25:100 |
| `--origin-radius-{small,medium,large}` | 6 · 10 · 12 — **but** `body[data-origin-theme=superhuman]:not(.Theme-legacy-origin) { --origin-radius-small: 4px !important }` (L8038), so effective small = **4px** |
| `--origin-radius-button-{small,medium,large,xlarge}` | 8 · 10 · 12 · 12 |
| Legacy-origin radius overrides (Classic) | button-small 2 · button-large 6 · half 2 · 1-and-half 3 · small 2 · medium 4 · large 6 |
| `--origin-axis-*` (shadow offset) | 0 · quarter 1 · half 2 · 1 4 · 1-and-half 6 |
| `--origin-blur-*` | 0 · half 2 · 1 4 · 1-and-half 6 · 2 8 · 2-and-half 10 · 3 12 · 4 16 · 5 20 · 6 24 |
| `--origin-spread-*` | 0 · half-quarter .5 · quarter 1 · half 2 · 1 4 |
| `--origin-size-control-{small,medium,large,xlarge,xxlarge}` | 30 · 34 · 40 · 44 · 52 px (L3260–3262, `[data-origin-theme=superhuman]`; control heights; icon buttons are square). **Beware look-alike Grammarly blocks**: `24 · 32 · 40 · 48 · 52` at L3313 is `[data-origin-theme=grammarly]`; likewise `--origin-radius-small: 4px / medium 6 / large 8 / button-small 4 / button-xlarge 8` at L2373–2383 and the `--origin-blue-40: #3e6cf4`, `--origin-neutral-0: #f5f5f5`, `--origin-purple-60: #5e47e5` palettes at L2484 / L2852 belong to the Grammarly theme used only by Superhuman Go. |
| `--origin-checkbox-size-{medium,large,xlarge}` | 16 · 20 · 24 |
| `--origin-z-index-{0,100,200,300,400,500,auto,bottom,top}` | 0,100,…,500, auto, -100, 99999 |
| `--origin-z-index-{modal,popover,tooltip}` | 1000 · 1010 · 1020 |
| App-level literal z-indices (frequency) | 1 (147) · 3001 (84, dialogs/overlays) · 2 · 250 (50, popovers) · -1 · 254 (27) · 100 · 3002 · 2000 · 1000 · 3003–3006 · 9999 · 2147483647 |
| Radii actually used by components (frequency) | 4px (163) · 2px (149) · 50% (98) · `var(--origin-radius-button-small)` (61) · `var(--origin-radius-small)` (50) · `var(--origin-radius-large)` (41) · 3px · 12px (`radius-3`) · 16px · 8px · 6px · 100px/`radius-25` (pills) |
| Gaps actually used | 8px (89) · 4px (62) · 12px (52) · 16px (38) · 24px · 10px · 6px · 20px · 2px |
| Opacity scale used | 1 · .5 (663) · 0 · .4 · .3 · .6 · .7 · .35 · .8 · .25 · .85 · .2 · .1 |

### 3.6 Mail colour palette (`:root`, L7808–8036) — 25 hues × 9 steps + `--origin-neutral-15`

`--origin-mail-color-<hue>-<step>`, steps 100,90,80,60,40,30,20,10,0. Used by labels (10/90 pairs), calendar event colours (all steps), AutoLabel icons (40). Light-theme label chips use **10 bg / 90 text**; dark theme flips to **90 bg / 10 text**.

| Hue | 90 | 40 | 10 | Hue | 90 | 40 | 10 |
|---|---|---|---|---|---|---|---|
| red | #860628 | #f72a42 | #fedbdb | storm | #0e374d | #268fa2 | #d5f7f6 |
| blush | #7a2525 | #d95972 | #ffcfde | blue | #0a476d | #4198d2 | #daedfb |
| cinnamon | #811800 | #f16333 | #ffe0c9 | cobalt | #093366 | #4180d2 | #dae8fb |
| sienna | #812d00 | #f18333 | #ffe9c9 | navy | #092466 | #4168d2 | #dae2fb |
| orange | #8f4900 | #ffab36 | #fff2c9 | pink | #602626 | #bf6174 | #ffdce7 |
| ochre | #75530a | #f5b428 | #feebbb | magenta | #602639 | #bf6193 | #ffdcf3 |
| yellow | #755c0a | #f5c428 | #fef1bb | orchid | #58256f | #c07be0 | #f2e0ff |
| olive | #706a15 | #e0d53a | #f9f5b8 | violet | #3f256f | #9e7be0 | #e8e0ff |
| lime | #30430c | #8fa226 | #f5f3bc | steel | #282927 | #898d86 | #eff2eb |
| field | #1d430c | #66a226 | #ecf7d5 | slate | #272829 | #86888d | #ebedf2 |
| moss | #0c4316 | #28a226 | #dbf7d5 | pewter | #292827 | #8d8a86 | #f2f0eb |
| forest | #0c432d | #26a258 | #d5f7dd | charcoal | #272929 | #868d8c | #ebf2f1 |
| green | #0c4243 | #26a28b | #d5f7eb | | | | |

All 226 values are in `tokens.json["themes"]["mail-palette (:root)"]` and `tokens.css`.

### 3.7 Label palette (`--label-background-color`, `--label-foreground-color`; consumers `.ThreadLabel`, `.AutoLabelTemplate`, `.AutoLabelTemplateDetailDialog`)

Superhuman themes (L118257–118431 named, L127953–128351 presets): bg = `mail-<hue>-10` (light) / `-90` (dark); text = `-90` (light) / `-10` (dark).

| Label class | Hue | Label class | Hue | Preset | Hue | Preset | Hue |
|---|---|---|---|---|---|---|---|
| `default` | cobalt | `graypink` | magenta | preset0 | orange | preset13 | steel |
| `seoul` | sienna | `watermelon` | red | preset1 | cinnamon | preset14 | slate |
| `pink` | pink | `sea` | blue | preset2 | blush | preset15 | red |
| `green` | green | `external` | ochre | preset3 | yellow | preset16 | ochre |
| `purple` | violet | | | preset4 | field | preset17 | sienna |
| `lavender` | orchid | | | preset5 | green | preset18 | olive |
| `orange` | orange | | | preset6 | lime | preset19 | moss |
| | | | | preset7 | blue | preset20 | storm |
| | | | | preset8 | violet | preset21 | forest |
| | | | | preset9 | pink | preset22 | navy |
| | | | | preset10 | pewter | preset23 | magenta |
| | | | | preset11 | cobalt | preset24 | orchid |
| | | | | preset12 | charcoal | | |

Gmail hex-coded labels (`.background-<hex>`, 118 entries, L118435+): each Gmail label colour is mapped to a hue; Classic themes render the literal hex as `--label-background-icon-color`, Superhuman themes use `mail-<hue>-40` for the icon, `-10` bg, `-90` text, and `--label-background-subdued-color` = `-10` (light) / `-80` (dark). Mapping (hex→hue): e09f81→cinnamon, e4c450→ochre, 8da2d8→navy, d5a1d7→violet, a8bbd2→navy, f1b1d5→red, beb7c0→cobalt, adcd98→forest, 95bbc6→storm, 94c6c9→steel, b0bdec→blue, f1b1a3→sienna, bdd1b0→steel, bcb4ee→violet, bdbdbd→steel, e39494/fbd3e0/f7a7c0/e66550→red, fbc8d9/f691b3→blush, ffc8af/efa093/ff7537/fb4c2f/cc3a21/ac2b16/822111→cinnamon, ffe6c7/f2b2a8/eaa041/cf8933/8a1c0a→sienna, fef1d1/ffd6a2/ffbc6b/ffad47/7a2e0b→orange, fce8b3/fcda83/f2c960/ffad46/a46a21/7a4706→ochre, ffdeb5/fbe983/fad165/684e07/594c05→yellow, aa8831→olive, fdedc1/d5ae49→lime, 42d692/16a765/04502e→moss, c6f3de/89d3b2/44b984/16a766/0b804b/076239/0b4f30→forest, a0eac9/43d692/3dc789/149e60/1a764d/0d3b44→green, 98d7e4/68dfa9/2a9c68/094228→storm, b3efd3/a4c2f4/4986e7/2da2bb→blue, c9daf8/4a86e8/285bac/1c4587/0d3472→cobalt, e3d7ff/b6cff5/6d9eeb/3c78d8→navy, fcdee8/f6c5be/e07798/b65775/711a36→pink, f691b2/994a64/83334c/662e37→magenta, b99aff/8e63ce/653e9b→orchid, e4d7f5/d0bcf1/b694e8/a479e2/3d188e/41236d→violet, ffffff/b9e4d0/a2dcc1/999999→steel, f3f3f3/efefef/cca6ac/464646→slate, ebdbde/c2c2c2→pewter, e7e7e7/cccccc/666666/434343/000000→charcoal.

Classic label palette (L8349–8477 Carbon, L9209–9337 Snow): bg default #b0bdd1 · seoul #ccc6c3 · pink #f3b9da · green #bdd1b0 · purple #c5bbda · lavender #bbc5ef · orange #efc5ad · graypink #d3b9c5; text **#fff on Snow**, **rgb(39,41,45) on Carbon**.

### 3.8 Calendar event colour tokens (`.Theme-light` / `.Theme-dark`, L9957–11592; 625 vars each)

Pattern per hue H (25 hues) and state: `--origin-calendar-color-H-{text,border,fill}-{accepted,unaccepted,accepted-past,unaccepted-past,accepted-create,accepted-create-past,unaccepted-create,unaccepted-create-past}` + `--origin-calendar-color-H-swatch` (= `fill-accepted`). Light defaults (red example, L9957): accepted fill `mail-H-20`, text `-90`, border `background-base-default`; unaccepted fill `background-base-default`, text/border `-60`; past accepted fill `-0`, text `-60`; create variants text `-80`, fill `-0`. Dark: accepted fill `-60`, text `-0`; past fill `-90`, text `-20`; unaccepted text `-20`, border `-30`. Later override blocks (L11357 light, L11451 dark) retune warm/grey hues (orange/ochre/yellow/olive text → `-90/-100`, grey hues → `-80`, steel/slate/pewter/charcoal past fills → literal #f5f8f2/#f2f3f7/#f7f6f2/#f1f8f7 light, #373835… dark). Use `tokens.json["calendar-light"]`/`["calendar-dark"]` verbatim rather than re-deriving. Classic equivalents (625 each, L8469 Carbon / L9329 Snow) use the **same** `--origin-calendar-color-H-*` names (there is no `legacy-calendar-*` prefix), declared on `:root, :host, [data-origin-theme=superhuman] [data-origin-mode=dark].Theme-legacy-origin.Theme-dark` (resp. `…[data-origin-mode=light].Theme-legacy-origin.Theme-light`). Because `:root` is in that selector list, the Classic values are also the unscoped fallback and are overridden by the later `.Theme-light` / `.Theme-dark` blocks. Per hue they carry `--origin-calendar-color-H-token` (the base colour, e.g. blue `rgb(115,182,219)`) plus the 24 text/fill/border × state vars and **no** `-swatch`; values are literal `rgb()` with fractional channels (blue accepted fill `rgb(99.8,153.8,184.2)`, accepted-past fill `rgb(63.32,86.12,100.68)`, accepted-create fill `#2f4049`, create border `#61686d`, unaccepted text `rgb(124.316…,169.786…,195.38…)`). `tokens.json` buckets `legacy-calendar-dark` / `legacy-calendar-light` hold them verbatim.

### 3.9 AI gradients (L100662 / L100669)

| Token | Classic (`.Theme-snow, .Theme-carbon`) | Superhuman (`.Theme-light, .Theme-dark`) |
|---|---|---|
| `--ai-gradient` | `linear-gradient(134deg, rgba(28,175,255,1) 20%, rgba(225,163,240,1) 62.3%, rgba(255,178,122,.9) 100%)` | `linear-gradient(to right, var(--origin-blue-30), var(--origin-mulberry-30), var(--origin-purple-40))` |
| `--ai-instruct-gradient` | `linear-gradient(134deg, rgba(223,119,233,1) 33.21%, rgba(255,178,122,.9) 87.49%)` | `linear-gradient(to right, var(--origin-mulberry-30), var(--origin-purple-40))` |
| `--ai-conic-gradient` | `conic-gradient(from var(--angle), rgba(255,178,122,.9), rgb(225,163,240), rgb(28,175,255), rgba(255,178,122,.9))` | `conic-gradient(from var(--angle), var(--origin-blue-30), var(--origin-mulberry-30), var(--origin-purple-40), var(--origin-blue-30))` |

`--angle` is animated 0deg→360deg by `@keyframes border-gradient-rotate` (L43777). Other gradient vars: `.MessageBar-color-gradient --gradient: linear-gradient(90deg,#f4e5ec 0%,#f3f4fb 37.98%,#e3e4fa 65.87%,#f0f2fa 100%)` (dark: `#474a77 0%,#40436f 50%,#373b66 100%`); footer team button `--grad-color-1 #5cc3fa`, `--grad-color-2 #a87de8`.

### 3.10 Classic (Snow / Carbon) literal palette

Derived from frequency analysis of colour declarations in unthemed rules (Snow) vs `.Theme-carbon` rules (Carbon). These are the values to reproduce the Classic generation.

| Role | Snow | Carbon |
|---|---|---|
| Window/background | `#fff` | `#27292d` (Electron `#27292D`) |
| Primary text | `rgba(0,0,0,.9)` | `hsla(0,0%,100%,.9)` |
| Secondary text | `rgba(0,0,0,.55)` | `hsla(0,0%,100%,.55)` / `.8` |
| Tertiary / muted | `rgba(0,0,0,.4)`, `.35` | `hsla(0,0%,100%,.4)`, `.35` |
| Disabled | `rgba(0,0,0,.5)` | `hsla(0,0%,100%,.5)` |
| Strong text | `rgba(0,0,0,.85)`, `#000` | `hsla(0,0%,100%,.85)`, `.98` |
| Accent (periwinkle) | `#aeb1dd`; hover/darker `#a0a4d9`; `#bec1e4` | same `#aeb1dd` / `#a0a4d9` |
| Link / info blue | `#54acdc`; `#57adda`; `#5cc3fa` | `#54acdc` |
| Row hover | `#f2f4fa` | `#363a40` |
| Selected | `hsl(220,45%,97%)` (#f4f6fb) | `#464b53` |
| Hairline / separator | `rgba(0,0,0,.09)`, `.1`; `1px solid #fff` | `hsla(0,0%,100%,.1)`, `.15`; `1px solid #27292d` |
| Subdued surface | `#ededed`, `#f6f6f6`, `#fafafa`, `#ebeef2` | `#2f3237`, `#18191a`/`#18191b`, `#555b64`, `#61686d` |
| Muted icon | `#bfc8d2`, `#929dac` | `#61686d`, `#929dac` |
| Error / critical | `#ef8e8e` | `#ef8e8e`, `rgb(189.4,126.6,127.4)` |
| AI purple | `#a87de8` | `#a87de8` |
| Tooltip bg | `#46494e` (text `rgb(235,238,242)`) | `#46494e` |
| Text selection | UA `Highlight` (no token) | UA `Highlight` |
| Date picker selected | `#aeb1dd` | `#a0a4d9` |

The `.Theme-legacy-origin` blocks (L8233 Carbon, L9100 Snow) map these onto `--origin-*` names so Origin components render in Classic colours; key ones: Carbon `background-base-default rgb(39,41,45)`, `text-base-default rgb(233,234,234)`, `text-base-subdued rgb(125,127,129)`, `border-base-default rgb(71,73,77)`, `background-elevated-default rgb(54,58,64)`, `link-text-primary rgb(77,152,194)`, `fill-hover-default rgb(82,84,87)`; Snow `text-base-default rgb(25,25,25)`, `text-base-subdued rgb(153,153,153)`, `text-base-accent rgb(166,166,166)`, `border-base-default rgb(217,217,217)`, `fill-hover-default rgb(204,204,204)`, `background-elevated-accent #dce2ea`, `background-key-default rgb(171,183,197)`, `select-fill-default #b4d5fe`, `actions-star #ffcb33`, `actions-reminder #ce9ece`, `actions-draft #83c1a3`, `actions-reject #da8d82`, `actions-unread rgb(174,177,221)`. Full lists in `tokens.json`.

### 3.11 Typography

**@font-face set** (CSS L14869–15073; 29 faces; `font-display: block` on 27 faces, `optional` on `color-emoji-override`, **absent** on `emoji-flag-fallbacks`; every `url()` carries `format("truetype")` even for woff2/otf **except** `emoji-flag-fallbacks`, whose `src` has no `format()`). Files live in `_extracted/web/fonts/` — 23 files, several shared between faces (Adelle ↔ Adelle Email regular/italic; SuperMailSans ↔ SuperMailSans Email regular/100/italic; only the bold/bold-italic Email cuts differ).

| Family | Weights/styles → file | Role |
|---|---|---|
| `Superhuman Adelle` | normal→37f1e549…woff2 · 100→82b124e2… · italic→1d807afd… · 700→6bd9c8c2… · 700 italic→df9b6590… | Classic UI sans (humanist slab-ish) |
| `SuperMailSans` | normal→61d96e9c… · 100→74d50302… · italic→411a2a1d… · 700→c52edd77… · 700 italic→66af9858… | Superhuman-generation UI sans |
| `Super Sans VF` | normal→d1adf9ff…woff2 (variable) | Origin token `--origin-font-family-sans-default` |
| `SuperMailSerif` | normal→f478bf3d… · italic→2620df8f… · 700→49f63470… · 700 italic→8c37bb79… | Email body serif option |
| `SuperSansMail Mono` | →8225d8c9…ttf | Code / mono in mail |
| `Superhuman Operator Mono Book` | →90f73807…otf | **Command palette (cmd-k) text**: `.Command-input`, `.Command-input-text-hint`, `.Command-item-title` / `-description` / `-sideTitle`, `.Dropdown-button`, `.Dropdown-menu-item-text` (8 rules, L143744–144765); pre-warmed at boot by a hidden `.preloadMono` element (page.js L436894; CSS L228085). **Not** used by `.Key` / `.Key-inner`, which use the UI sans at 12px (L15866–15878). |
| `Superhuman Consolas Email` | →829673d3… | Email body mono |
| `Superhuman Adelle Email` | normal→37f1e549… · italic→1d807afd… · bold→7663d875… · bold italic→3562d207… | Composer/email body (Classic) |
| `SuperMailSans Email` | normal→61d96e9c… · 100→74d50302… · italic→411a2a1d… · 700→d8de6507… · 700 italic→30e8f67e… | Composer/email body (Superhuman) |
| `color-emoji-override` | `src: local("Apple Color Emoji"), local("Segoe UI Emoji"), local("Noto Color Emoji")`; `unicode-range: U+2049, U+203C, U+2639, U+263A, U+2B05-2B0B, U+2190-2199` | forces colour emoji for ambiguous symbols |
| `emoji-flag-fallbacks` | →8a95c13f…woff2 (1.9 MB); `unicode-range: U+1F3F3, U+1F1E6-1F1FF` | flag emoji on Windows |

Not loaded despite being referenced by tokens: `Super Sans Mono VF`, `Super Serif VF`, `Matter`, `Inter` (fall through to system fallbacks).

**Font stacks**

| Name | Stack | Where |
|---|---|---|
| Classic UI | `"Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"` | 1,009 rules (default) |
| Superhuman UI | `SuperMailSans, "Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"` | 1,009 rules under `.Theme-dark:not(.Theme-legacy-origin) X, .Theme-light:not(.Theme-legacy-origin) X` |
| Email body Classic / Superhuman | `"Superhuman Adelle Email", …` / `"SuperMailSans Email", "Superhuman Adelle Email", …` (same emoji tail) | quoted/unquoted content `*:not(.sh-preserve-font-family)` |
| Command palette (default) | `"Superhuman Operator Mono Book", sans-serif` (8 rules) | `.Command-input`, `.Command-item-*`, `.Dropdown-button`, `.Dropdown-menu-item-text`, `.preloadMono`. LaunchDarkly string flag `COMMAND_K_FONT` ∈ `operator` (default) · `supersans` · `supersans-mono` is read at page.js L343323 and emitted as `.Command-font-<value>` on `.Command` (L343641): `.Command-font-supersans .Dropdown-button` → UI sans 14px / 20px; `.Command-font-supersans-mono .Dropdown-button` → `"SuperSansMail Mono", sans-serif !important` (L143763–143800). Developer cmd-k commands `Developer: Change CMD+K Font: Operator / SuperSans / SuperSans Mono` and `Developer: Reset CMD+K Font` (L347555–347594) create/delete a local flag override. |
| Keys (`.Key-inner`, `.KeyHint-inner`) | UI sans (Adelle under Classic, SuperMailSans under Superhuman), 12px (+1px low-DPI) | L15866–15878 |
| Mono | `"SuperSansMail Mono", sans-serif !important`; `Fira Code, Fira Mono, Menlo, Consolas, DejaVu Sans Mono, monospace` (code blocks) | |
| Serif | `SuperMailSerif, Georgia, serif` | |
| Origin tokens | `--origin-font-family-sans-default: 'Super Sans VF', '-apple-system', 'Segoe UI', 'sans-serif'` · `--origin-font-family-mono-default: 'Super Sans Mono VF', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'` · `--origin-font-family-serif-default: 'Super Serif VF', 'Charter', 'Cambria', 'Georgia', 'serif'` · `--origin-font-family-heading-*` = sans-default | L1510–1519 |
| `--origin-font-family-sans-secondary` | **undefined** in the superhuman theme (only the `[data-origin-theme=grammarly]` block L2429 defines `'Matter', 'Inter', '-apple-system', 'Segoe UI', 'sans-serif'`). Consumers: `.origin-heading` (L1093: `font-weight: var(--origin-font-weight-medium); font-family: var(--origin-font-family-sans-secondary); font-feature-settings: normal`) and `.origin-token-typography-heading-*` (L1005–1035, L1097). Only inside `.AssistantHost [data-origin-theme]` (L206990; Superhuman-generation variant L207005) are **all** Origin font tokens (`sans-default`, `sans-secondary`, `heading-*`, plus GDS `--font-stack-inter` / `--font-stack-matter`) redefined to the Adelle / SuperMailSans UI stacks. | Outside Superhuman Go `.origin-heading` falls back to the inherited font, while `.origin-typography` and the other `font-family: var(--origin-font-family-sans-default)` consumers in Origin core CSS (L1042–1069, L5216, L6283, L7171, L7183, L7587, L7617) genuinely render in **Super Sans VF** (loaded at L14954). |
| Native tab bar | `".SFNSText-Regular", BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Arial, sans-serif`, 16px base, items `.8em` | electron_index.js |

**Rendering**: `-webkit-font-smoothing: antialiased` on essentially every text rule (1,040×); `-moz-osx-font-smoothing: grayscale` in Origin typography; `font-feature-settings: "ss01" on, "cv08" on` (`.origin-typography`), `"ss03" on, "ss01" on` (`.origin-token-typography-*`), `normal` for headings.

**Low-DPI rule** (the single most repeated typographic idiom, 600+ times):
```css
.X { -webkit-font-smoothing: antialiased; font-size: 12px }
@media (max-resolution: 1dppx) { .X { font-size: calc(12px + 1px); letter-spacing: .005em } }
```
Every app text size N has a `calc(Npx + 1px)` + `letter-spacing: .005em` companion for non-retina screens. The clone must apply this bump globally per size.

**Origin type-scale tokens** (L1520–1556)

| Token set | xsmall | small | medium | large | xlarge | heading xxsmall | heading xsmall | heading small | heading medium | heading large | heading xlarge |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `--origin-text-size-*` / `--origin-heading-size-*` | 12 | 14 | 16 | 18 | — | 14 | 16 | 18 | 20 | 24 | 28 |
| `--origin-line-height-*` | 18 | 21 | 24 | 27 | — | 17.5 | 20 | 22.5 | 25 | 30 | 35 |
| `--origin-paragraph-*` (spacing) | 16 | 18 | 24 | 36 | — | | | | | | |
| `--origin-font-weight-heading-*` | | | | | | 500 | 500 | 500 | 500 | 500 | 500 |
| `--origin-letter-spacing-*` | 0 | 0 | 0 | 0 | | 0 | 0 | 0 | 0 | 0 | 0 |
| Weights: `--origin-font-weight-{light 300, regular 400, medium 500, semibold 600, bold 700}` | | | | | | | | | | | |

Utility classes: `.origin-text-{large,medium,small,xsmall}`, `.origin-heading-{xlarge…xxsmall}` (use the tokens above). `.origin-token-typography-*` (rem-relative, `--origin-rem: 16` → multiply by 14): heading-large 28/32 w700 ls -0.0025em; heading-medium 24/32 w700 ls -0.002em; heading-small 20/24 w600; heading-x-small 16/24 w600; heading-xx-small 14/21 w600; text-large 18/32; text-medium 16/24; text-small 14/21.14; text-x-small 12.04/18.02 — all `all:unset; letter-spacing:normal; font-weight:400` first.

**Empirical app type scale** (what components actually set; counts of `font-size` decls incl. the +1px twins)

| Size | Count | Typical line-height | Typical use |
|---|---|---|---|
| 10px | 87 | 12px | micro labels, badges |
| 11px | 17 | 12–15px | counters |
| 12px | 1,297 | 16px (417×) | **body default**: list rows, menus, tooltips, settings, labels |
| 13px | 28 | 16–18px | some inputs; `13.5px`, `14.01px !important` (email body normalisation) |
| 14px | 417 | 20px (329×) | thread subject, message body, inputs, buttons |
| 16px | 182 | 20–24px | section headers, compose subject |
| 17–18px | 16 | 24px | dialog titles |
| 20–21px | 85 | 24–28px | page titles, onboarding |
| 24px | 15 | 32px | hero headings |
| 28–32px | 21 | 32–40px | splash / inbox-zero |

Weights used: `normal/400` (721), `600` (304 — the "medium emphasis" weight), `bold/700` (155), `500` (20), `100` (6), `540` (2, variable font). Letter-spacing used: `.005em` (low-DPI), `0`, `.06px`, `.2px`, `-0.0225em`, `.017em`, `-0.01em`, `.277em` (all-caps micro labels), `-0.0025em/-0.002em` (big headings). `-0.0225em` (and `-0.01em` under `max-resolution: 1dppx`) is the Operator Mono command-palette tracking — `.preloadMono { font-family: "Superhuman Operator Mono Book", sans-serif; font-size: 12px; line-height: 4px; -webkit-font-smoothing: antialiased; letter-spacing: -0.0225em }` (L228085).

### 3.12 Focus ring, selection, scrollbars, cursors

| Concern | Rule |
|---|---|
| Keyboard focus (Origin) | `outline: 2px solid var(--origin-color-border-focus-default)` (49×) → light #bfbcb6 / dark #73716d; alt `2px solid var(--origin-color-button-primary-fill-default)` (30×) for primary controls; `2px solid var(--origin-color-border-brand-default)` |
| Keyboard focus (links) | `a.keyboard-focused { border-radius:3px; outline: var(--origin-color-border-base-active) solid 2px !important; outline-offset: 2px; text-decoration:none !important }`; Classic: `outline-color: #aeb1dd; outline-offset: -1px !important` (L15194) |
| Classic focus glow | `box-shadow: 0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` |
| Pulse ring | `box-shadow: 0 0 0 0 → 0 0 0 3px var(--origin-purple-30, #bea1f5)` |
| `::selection` | `background-color: var(--origin-color-text-selection-default, Highlight)` (L3328) → light `#4198d233`, dark `#4198d266`; Classic has no token so UA `Highlight`. Inputs (`.Day-input`, `.Time-input`, `.Command-input`) restyle selection per theme. |
| Scrollbar (Origin dropdowns, L3888) | `::-webkit-scrollbar { width: var(--origin-space-3) }` (12px); track `margin-block: var(--origin-radius-5); background: transparent`; thumb `border: var(--origin-space-half) solid transparent; border-radius: var(--origin-radius-25); background-color: var(--origin-color-border-base-subdued); background-clip: padding-box` |
| Scrollbar fade | `@property --scroll-opacity { syntax:"<number>"; initial-value:0; inherits:true }`; containers set `--scroll-opacity: 0`, `.showScrollBar`/thumb hover → `.5`; `transition: --scroll-opacity .2s ease-in-out` |
| Hidden scrollbars | `.simplebar-hide-scrollbar::-webkit-scrollbar { display:none }` (SimpleBar used for custom scrolling) |
| Cursors | `pointer` (462), `default` (134), `not-allowed` (44), `move` (27), `text` (19), `grab`/`grabbing` (10/12) |
| `color-scheme: dark` | only inside Superhuman Go (L197286); the main app does not set `color-scheme` |

### 3.13 Motion

| Token / idiom | Value |
|---|---|
| `--origin-animation-duration` | 0.2s (modal fade/scale in/out) |
| `--origin-accordion-animation-duration` / `-easing` | 300ms / `cubic-bezier(0.87, 0, 0.13, 1)` (0ms under `prefers-reduced-motion: reduce`) |
| `--origin-multiselect-animation-duration` / `-easing` | 300ms / `cubic-bezier(0.87, 0, 0.13, 1)` |
| `--origin-duration` (circular loader) | 1.2s |
| `--origin-bulk-actions-animation-duration` | 0.2s |
| Most common transitions | `opacity 150ms ease` (79) · `color 150ms ease, background 150ms ease, box-shadow 150ms ease, border-radius 150ms ease` (14) · `box-shadow 100ms ease` (12) · `150ms ease` · `fill 150ms ease` · `box-shadow 150ms` · `opacity 200ms ease` · `box-shadow 200ms ease` · `box-shadow 150ms ease-in-out` · `box-shadow .3s ease-out` · `background .3s ease-out` · `background-color 150ms ease` |
| Signature easings | `cubic-bezier(0.165, 0.84, 0.44, 1)` (opacity .6s, ease-out-quart) · `cubic-bezier(0.25, 0.46, 0.45, 0.94)` (box-shadow .4s) · `cubic-bezier(0.19, 1, 0.22, 1)` (transform 200ms, ease-out-expo) · `cubic-bezier(0.525, 0.0825, 0.215, 1.18)` (transform .2s overshoot, with `visibility 0s .4s`) · `cubic-bezier(0.4, 0, 0.2, 1)` · `cubic-bezier(0.3, 0, 0.6, 1)` |
| Stepped (sprite) transitions | `transform 704ms steps(101)`, `transform 704ms steps(18)`, `fill linear 64ms`, `background 66ms linear`, `padding 66ms step-start, margin 66ms step-start`, `opacity .2s linear, width .2s step-end/step-start` |
| `@keyframes breathe` | 0% opacity .5 → 100% opacity 1 |
| `@keyframes shake` / `Keystroke-shake` | translateX 0 → 10px → 0; used as `shake .15s ease 2` |
| `@keyframes shine` | `to { background-position: right -100px top 0 }`; `shine 2s ease infinite` (skeleton shimmer, `--shine-rgb: 231,231,231` light / `66,66,66` Carbon) |
| `rotate-clockwise 1000ms infinite linear` | spinners (30×) |
| Others | `animate-placeholder 4s linear .5s infinite`, `delayedFadeIn 350ms`, `tutorial-fade-in .8s .5s`, `tutorial-fade-out .3s`, `origin-skeleton-loader-shimmer 2s ease-in-out infinite`, `origin-skeleton-loader-fade-in-down 300ms`, `origin-branded-loader-* 1.98s cubic-bezier(0.5,0,0.3,1)`, `origin-squircle-pulse 2.5s`, `traySlideUp` (bottom -14px → -7px), `split-tab-enter/pulse`, `scale-in/scale-out`, `slide-in`, `rdp-fade/slide` (react-day-picker) |
| Reduced motion | CSS `@media(prefers-reduced-motion: reduce)` zeroes Origin accordion/multiselect; app setting `reduceMotion` (cmd-k "Inbox Zero: Enable/Disable Animated Images", aliases "Reduce Motion", "Allow Motion", "Disable Motion", "Enable Motion") |

### 3.14 Secondary token system — Grammarly Design System (GDS) inside Superhuman Go (L189461–204230)

Only used by the embedded assistant (`.AssistantHost`, `[data-gds-theme]`, `[data-superhuman-go-theme=true]`). Families: `--{blue,blue-gray,gold,green,magenta,neutral-gray,purple,red,teal}-N` palette (93), `--color-*` semantic (136 light / 136 dark), `--button-*` (77/65), `--space-{quarter,half,0,1,1-and-half,2,3,4,5,6,8,10,12,14,16,18,20}` = `calc(k px * var(--rem,16))` (0.0625…5 → 1…80px), `--radius-{half,0,1,1-and-half,2,2-and-half,3,4,5,6,25}` = 2…100px, `--elevation{100,200,300}-{border,shadow}`, `--elevation-{low,medium,high}-{border,shadow}` (`0px 1px 4px 0.5px`, `0px 1px 8px 0.5px`, `0px 2px 12px 0.5px`), `--rem: 16`, `--font-stack-inter`, `--font-stack-matter` (remapped to Adelle / SuperMailSans inside `.AssistantHost`), `--z-index-{modal 1000, popover 1010, tooltip 1020}`, `--color-border-focus-default` (#027e6f GDS / #73716d #bfbcb6 Superhuman override), `--superhuman-go-color-border-focus-default` (#bcbcbc / #707070). All values in `tokens.json` (`gds-*` buckets). The clone can omit GDS entirely unless it ports Superhuman Go.

### 3.15 Native tab bar & window colours (Electron)

| Item | Value |
|---|---|
| Window/BrowserView background (`electron_main.js` L8216–8223) | computed theme `carbon` → `#27292D`; `dark` → `#292827`; otherwise `#FFFFFF`; `auto` → `nativeTheme.shouldUseDarkColors ? carbon : snow`; `origin-auto` → `dark : light`; unknown → `light` |
| Tab bar app background (`electron_index.js` L9459) | `carbon` or image-backdrop or login screen → `#27292D`; `dark` → `#292827`; else `#FFF`; applied via `WindowElectronPreload.updateMainWindowBackgroundColor` |
| `.TabBar` | `height:40px; border-bottom:1px solid rgba(0,0,0,.1); transition: border-color 150ms ease; -webkit-app-region: drag`; `.carbon` border `hsla(0,0%,100%,.1)`; `.light/.dark` border `var(--origin-color-border-base-subdued)`; `.zero` transparent |
| `.Tabs` | `margin: 1px 75px 0` (macOS traffic lights) / `.Tabs-Windows` 129px |
| `.Tabs-item` | `padding:0 1em; font-size:.8em; height:24px; line-height:22px; margin:7px 0 8px 8px; border-radius:4px; border:1px solid rgba(0,0,0,.1); color:rgba(0,0,0,.4); transition: border-color 150ms ease, color 150ms ease, opacity 50ms ease-out`; hover/active `rgba(0,0,0,.85)`; Carbon/zero `hsla(0,0%,100%,.1)` border, `.4`→`.85` text; light/dark border `border-base-subdued`, text `color-mix(var(--origin-color-text-base-default), transparent 40%)` → `text-base-default`; `.Tabs-tab-blurred { opacity:.8 }` |
| Account colour dots (`svg.Account-color-indicator`, 8×8, radius 2px, opacity .45 → .9) | Classic: thistle #c4bbd3 · orchid #e4cde0 · bubblegum #efcbe9 · sea #b2cae5 · water #aed8ea · shell #cfdfe1 · woods #aec8cb · grass #b4e3cc · leaf #d1d6b7 · wine #d8baba · blush #edbcb5 · honey #f5d2aa. Superhuman (`.light/.dark/.originZero`): thistle #714cb6 · orchid #733192 · bubblegum #8d3d62 · sea #1141a8 · water #1173a8 · shell #146a80 · woods #148072 · grass #148018 · leaf #468014 · wine #c25000 · blush #d95972 · honey #db8000 |

---

## 4. Behaviour & interactions

### 4.1 Theme state model

| Concept | Values / behaviour |
|---|---|
| Account setting `theme` | `"snow" \| "carbon" \| "auto" \| "light" \| "dark" \| "origin-auto"`; missing/invalid → computed `light` |
| Computed theme (`Xw` enum) | `Snow`, `Carbon`, `Light`, `Dark` |
| OS matching | `auto` → `matchMedia('(prefers-color-scheme: dark)').matches ? carbon : snow`; `origin-auto` → `dark : light`. `Main` registers a `matchMedia` change listener (`_onMatchMediaChange`) and re-runs `updateTheme()` live. |
| Appearance axis (ThemePicker/cmd-k) | `auto`, `light`, `dark` |
| Style axis | `superhuman` (Origin), `classic` |
| Transition table (page.js L272079) `next = table[axisValue][currentSetting]` | `auto`: snow→auto, carbon→auto, auto→auto, light→origin-auto, dark→origin-auto, origin-auto→origin-auto · `light`: snow/carbon/auto→snow, light/dark/origin-auto→light · `dark`: snow/carbon/auto→carbon, light/dark/origin-auto→dark · `superhuman`: snow→light, carbon→dark, auto→origin-auto, light/dark/origin-auto unchanged · `classic`: snow/carbon/auto unchanged, light→snow, dark→carbon, origin-auto→auto |
| Actions | `SetThemeAction(theme, {manually, source})` (page.js L272118): profiler `ui.set_theme { theme, manual: opts.manually ?? true, source }` → `settings.set("theme", theme)` → **only when `manually`** `localStorage.setItem("themeLastChangedUnixMS", String(Date.now()))` → if flag `ORIGIN_COLORS` and string flag `ORIGIN_APP_ICON === "match-theme"`, `NativeApi.updateAppIcon({ iconName: ["snow","carbon","auto"].includes(theme) ? "legacy" : "origin" })` (Electron swaps the app icon with the style axis; `electron_main.js` L1141 `updateAppIcon`). `UpdateThemeStyleAction` (L272165) / `UpdateThemeAppearanceAction` (L272175) look up the transition table and run `SetThemeAction`. Sources seen: `"cmd+k"`, `"theme-settings"`, `"appearance-settings"`, `"style-settings"`, `"ctrl+t"`, `"ctrl+shift+t"`. Developer actions (L431230–431256): `ToggleThemeAction` cycles `snow → carbon → dark → light` (just `snow ↔ carbon` without `ORIGIN_COLORS`) and toasts `Switched to theme: <Name>`; `ToggleSameToneThemeAction` swaps generation keeping tone (snow↔light, carbon↔dark; no-op into Origin themes without `ORIGIN_COLORS`) with the same toast. |
| Apply (`Main.updateTheme`) | 1) resolve auto; 2) `sz = "Theme-" + (theme || "light")`; 3) remove every body class starting `Theme-` except `sz`; 4) `body.dataset.originTheme = "superhuman"`; 5) add classes per §2.1 matrix; 6) set `data-origin-mode` light/dark; 7) `viewState.tree.set("computedTheme", theme)`. |
| Pre-boot flash avoidance | `ThemeStorage` (page.js L259130): `getThemeSetting(email)` reads `localStorage["<email>:theme"]` and returns it only if ∈ the six valid values, else `null`; `setThemeSetting(email, theme)`; `getComputedTheme(email)` → `auto` → `getSystemThemePreference()`, `origin-auto` → `getOriginSystemThemePreference()`, a computed theme → itself, anything else → `Xw.Light`. Read at L330929 / L333936 to seed `computedTheme` before React mounts. `CommitSettingsToTreeAction` (L259146) writes it on every settings commit and also forwards `{ emailAddress, accountColor, theme, isDemoAccount, autocorrectEnabled }` to Electron via `NativeApi.setAccount(...)`. Demo-account sign-in (L273318) additionally pushes the theme to the background worker: `portal.invoke("backgroundSettings", "set", ["theme", theme])`. |
| Remote migration | `_maybeUpdateThemeFromLaunchDarkly` (L431307): skipped if `Date.now() - themeLastChangedUnixMS < cR.CZt`, where **`CZt = 864e5` = 24 h** (page.js L127438; the shared one-day constant); requires flag `ORIGIN_COLORS`; string flag `ORIGIN_OPT_IN` ∈ `dark\|light\|carbon\|snow\|auto\|origin-auto` (set directly), `origin` (map dark/carbon→dark, light/snow→light, auto→origin-auto), `legacy` (reverse), anything else → no-op. If the result differs from the current setting it runs `SetThemeAction(next, { manually: false, … })` and, for Superhuman employees only, shows `Theme updated from LaunchDarkly - <flagValue>`. Flag `ORIGIN_SNOW` switches Classic to the `.Theme-legacy-origin` bridge rendering. |
| Electron | Account theme setting is forwarded to main; `_getComputedTheme`/`_getComputedThemeColor` pick the window background (#27292D / #292827 / #FFFFFF) on tab switch (`window.setBackgroundColor`, `view.setBackgroundColor`). `html.isElectronNativeWithoutBackdrop` offsets the page by the 41px native tab bar. |
| Origin `ThemeProvider` | React provider (page.js L178410) sets `data-origin-theme`/`data-origin-mode` either on a wrapper `<div>` or directly on a host element via `dataset.originTheme/originMode`; context `{ mode, updateMode, theme }`. Popover content, toasts and tooltips force `data-origin-mode="dark"` (dark surfaces in both themes); popovers in `adaptive` mode follow the page. `origin-menu-dropdown` omits the attributes when mode is `auto`. |
| Migration helpers | `MigratedIcon` (page.js L201458) / `MigratedSpinner` (L239451): render Origin icon / `OriginCircularLoader` when `document.body.classList` has `Theme-light`, `Theme-dark` or `Theme-legacy-origin`, else legacy SVG. Use the same predicate in the clone if both generations are kept. |

### 4.2 Command palette (cmd-k) theme commands (page.js L348100–348230)

| Condition | Command id | Title | Aliases |
|---|---|---|---|
| flag `ORIGIN_COLORS` | `MATCH_OS_THEME` (L348114; shown only if setting ∉ {auto, origin-auto}; action: current ∈ {snow, carbon, auto} → `SetThemeAction("auto")`, else `"origin-auto"`) | `Set Theme: Match macOS` / `Match Windows` / `Match operating system` | `Set Theme: Match Device`, `Set Theme: Match OS` |
| flag `ORIGIN_COLORS` | `THEME_TOGGLE_ORIGIN` (L348134) | `Set Theme Style: Superhuman` (when current is snow/carbon/auto) else `Set Theme Style: Classic` | — ; action maps snow→light, carbon→dark, auto→origin-auto, light→snow, dark→carbon, default→auto |
| flag `ORIGIN_COLORS` | `ENABLE_DARK_THEME` (L348080; shown if setting ∉ {carbon, dark}) | `Set Theme: Dark` | `Enable Dark Theme`, `Enable Dark Mode`, `Disable Light Theme` — action: current ∈ {snow, carbon, auto} → `SetThemeAction("carbon")`, else `"dark"` |
| flag `ORIGIN_COLORS` | `ENABLE_LIGHT_THEME` (L348097; shown if setting ∉ {snow, light}) | `Set Theme: Light` | `Enable Light Theme`, `Enable Light Mode`, `Disable Dark Theme` — action: current ∈ {snow, carbon, auto} → `"snow"`, else `"light"` |
| no `ORIGIN_COLORS` (legacy picker, L348169) | `ENABLE_SNOW_THEME` | `Set Theme: Snow` | `Enable Snow Theme`, `Enable Light Theme`, `Enable Light Mode` (+ `Disable Carbon Theme`, `Disable Dark Theme`, `Disable Dark Mode` when current is carbon) |
| no `ORIGIN_COLORS` (L348186) | `ENABLE_CARBON_THEME` | `Set Theme: Carbon` | `Enable Carbon Theme`, `Enable Dark Theme`, `Enable Dark Mode` |
| no `ORIGIN_COLORS` (L348200) | `MATCH_OS_THEME` | `Set Theme: Match <os>` | `Set Theme: Match Device` |

Only commands for themes other than the current one are listed; `defaultScore` 1.5 (style toggle .95); all share one icon (`hS`, legacy icon module 83659). A separate `THEME_SETTINGS` command (L346960) titled `Theme Settings` with aliases `Appearance Settings`, `Set Theme Style` opens the settings section.

**Keyboard shortcuts.** There is no user-facing shortcut, but with the LaunchDarkly flag `DEV_COMMANDS` (L431846) two developer commands are registered: `DEVELOPER_TOGGLE_THEME`, key `ctralt+t` (rendered `control t` on macOS, `alt t` elsewhere — `getCtraltKeyString()` L138893), title `Developer: Toggle Theme (Carbon/Snow)` → `ToggleThemeAction`; and `DEVELOPER_TOGGLE_THEME_SAME_TONE`, key `ctrl+shift+t`, title `Developer: Toggle Theme Same Tone (Light/Snow, Dark/Carbon)` → `ToggleSameToneThemeAction`. The shortcuts-help dialog lists the first as `Toggle Theme` in its *developer* section (L389156) beside `Baseline Grid` (`ctralt+g`). `index/key_combos.txt` records `ctrl+shift+t` ×2.

**Motion command** (L348221): `TOGGLE_REDUCED_MOTION`, title `Inbox Zero: ${reduceMotion ? "Enable" : "Disable"} Animated Images`, aliases `Reduce Motion`, `Allow Motion`, `Disable Motion`, `Enable Motion`, `defaultScore` 0; flips `settings.reduceMotion` and shows the hint toast `Animated Images Disabled` / `Animated Images Enabled` (L206573).

### 4.3 ThemePicker visuals (L184133–184310)

| Element | Style |
|---|---|
| `.ThemePicker` | `display:flex; flex-direction:row; margin-top/bottom: var(--origin-space-x-xlarge,16px); gap: var(--origin-space-x-xlarge,16px); color: rgba(0,0,0,.95)` (Origin: `var(--origin-color-text-base-default)`) |
| `.ThemePicker h2` | UI font; `font-size:12px` (+1px low-DPI); `font-weight:normal; line-height:16px; position:relative; top:1px; margin-bottom: var(--origin-space-x-xsmall,4px)` |
| `.ThemePicker-column`, `.ThemePicker-column div` | `display:flex; flex-direction:column; gap: var(--origin-space-x-xsmall,4px); width:100%` |
| `.ThemePicker-Label` | `padding: calc(var(--origin-space-x-large,8px) - 1px) var(--origin-space-x-large,12px); border:1px solid rgba(0,0,0,.09); display:flex; align-items:center; gap: var(--origin-space-x-medium,8px); border-radius: var(--origin-radius-button-small,8px); color: rgba(0,0,0,.55); cursor:pointer`; Origin: color `text-base-subdued`, border `border-base-subdued`, hover border `var(--origin-neutral-60)`; Classic hover border `rgba(0,0,0,.3)` |
| `.ThemePicker-Label.classic` | `border-radius:2px; border-color: rgba(0,0,0,.09)` (dark: `hsla(0,0%,100%,.09)`), hover `.3` |
| `:has(input:checked)` | `border-color: var(--origin-color-border-base-active,#bec1e4); color: var(--origin-color-background-brand-default); font-weight:600; background:#f2f4fa` (Origin: `var(--origin-color-background-brand-subdued)`); hover border `#a0a4d9` (classic) / `var(--origin-purple-60)`; `.classic` checked text `#000` |
| `.ThemePicker-Label span` | UI font, `12px` (+1px low-DPI) |
| Icons | Origin `c5.I` icon component, `size:"small"`, `variant:"inherit"`; appearance icons: system (`enq`), light (`enB`), dark (`enW`, Moon 20×20 `fill:#141413` path); style icons: Superhuman logo (`c$.L`), Classic 12×16 svg |
| `.ThemePicker-superhuman-icon`, `.ThemePicker-classic-icon` (L184322–184349) | `height:24px; width:24px; display:flex; align-items:center; justify-content:center; color:#fff; margin:-4px 0; margin-left:-4px`. Superhuman tile: `border-radius:6px; background: linear-gradient(198deg, #8dcaf2 -33.4%, #9e7be0 45.59%, #da7cb4 89.22%)`. Classic tile: `border-radius:2px; background: linear-gradient(223deg, #aeb1dd 19.5%, #1cafff 183.69%)`; `[fill*=red] { fill:#fff }`; `svg { margin-top:1.5px }` |
| `.ThemePicker-Label input` | visually hidden radio: `opacity:0; height:0; width:0; position:absolute` |
| `.ThemePicker-Label span` (cont.) | `font-weight: inherit; line-height:16px; position:relative; top:1px` — the 600 weight comes from the checked label |
| Classic Carbon quirk | `.Theme-carbon .ThemePicker { color: rgba(0,0,0,.95) }`, `.Theme-carbon .ThemePicker .ThemePicker-Label { color: rgba(0,0,0,.55) }` and checked `background:#f2f4fa` (L184143 / L184192 / L184275) — under Classic Carbon the new picker keeps **light** label colours; only `.classic` borders switch to `hsla(0,0%,100%,.09)` / hover `.3`. Reproduce as-is or treat as a Superhuman bug. |
| Legacy picker (`_renderOldThemePicker`) | `.Theme-subheader { padding-top:20px; margin-bottom:0 }` (L38019), `.Theme-Label { cursor:pointer }` (L38024), `.Theme-footer { padding-top:17px; padding-bottom:2px }` (L38028) — layered over `.Dialog-subheader` / `.Dialog-footer`; radios are the generic `.Dialog-radio-button`; the footer link colour is `.Dialog-link { color:#54acdc }` (Origin: `link-text-primary`) |

### 4.4 Edge cases

- Theme classes are on `<body>`, but `html.isDesktop … body` paints background; the Electron window colour is set separately — both must change together to avoid a flash.
- `.ForceSnowTheme` subtrees (contact pickers, `AvatarStack-button`) stay light inside Carbon (`rgb(245,245,245)` button bg).
- `.isInboxZero` (background image) forces white text/icons and transparent tab-bar border (`.zero`).
- Several components hard-code a theme class on their own root to pin a tone regardless of the body theme: `McpAuthLayout Theme-light` (page.js L205525), `OutOfOfficeReplyDialog outlook|isGoogle Theme-light`, `MicrosoftSignatureSettings-dialog Theme-light`, `Collaborator-guest-tag Theme-dark`. This only re-targets `.Theme-light X` / `.Theme-dark X` selector rules — the `--origin-*` token values still come from the nearest `[data-origin-mode]` ancestor (body), so it is safe only for components styled by `.Theme-*` selectors, not by tokens.
- `.ForceSnowTheme` is a prop-driven class (`ForceSnowTheme: this.props.forceSnowTheme`, L228116 etc.) on `ContactSelectorList` / `ContactSelectorItem` / `ContactPicker-*`; the CSS carries `:not(.ForceSnowTheme)` guards (L21960–22098) so the Carbon/dark overrides skip those nodes.
- Classic re-skins Origin-built controls by redefining tokens on a subtree, e.g. `.Theme-snow:not(.Theme-light) .CalendarSettings .CalendarSettings-options, .Theme-carbon:not(.Theme-dark) … { --origin-color-text-base-default: rgba(0,0,0,.8); --origin-color-fill-base-default: transparent; --origin-color-border-base-default: rgba(0,0,0,.25); --origin-color-fill-activated-accent: #aeb1dd; --origin-color-border-activated-accent: #aeb1dd; --origin-color-icon-base-inverse: #fff }` (L79233). Expect this pattern wherever Origin controls are embedded in Classic screens.
- Tooltips/toasts/popovers (Origin) are always `data-origin-mode="dark"`: in light theme they are dark surfaces (`#383735` tooltip bg, white text).
- `--origin-color-fallback` is never defined (0 declarations); `var(--origin-color-fallback, <literal>)` is a build artefact meaning "use the literal" (1,330 occurrences, mostly in `.Theme-light` / `.Theme-dark` rules).

---

## 5. Data & API touched

| Store | Key / shape |
|---|---|
| Account settings (synced; endpoint not specific to theming — settings sync endpoint unconfirmed) | `theme: "snow"\|"carbon"\|"auto"\|"light"\|"dark"\|"origin-auto"`; `reduceMotion: boolean` |
| `localStorage` | `"<emailAddress>:theme"` (pre-boot theme), `"themeLastChangedUnixMS"` (string epoch ms), `"dismissedCustomBannerMessage"` (unrelated, same block) |
| `viewState.tree` | `computedTheme`, `userSettings`, `deviceSettings` |
| LaunchDarkly flags (`pt.Jc.*`) | `ORIGIN_SNOW`, `ORIGIN_COLORS`, `ORIGIN_OPT_IN` (string), `CUSTOM_BANNER_MESSAGE`, `AI_DISCLAIMER_BANNER` |
| Profiler | `ui.set_theme { theme, manual }` |
| Electron IPC | account `accountThemeSetting` per tab → `_getComputedThemeColor`; preload `updateMainWindowBackgroundColor(hex)`; `NativeApi.getZoomFactor()` → `--native-tabbar-height` |
| Fonts | `https://mail.superhuman.com/~backend/build/<hash>.(woff2\|ttf\|otf)` — ship locally from `web/fonts/` |
| `/~backend/v3/*` | none are theme-specific (settings persistence covered by the settings subsystem spec) |

---

## 6. Strings (exact UI copy)

| Context | String |
|---|---|
| Settings section header | `Theme` |
| New picker column headers | `Appearance` · `Style` |
| Appearance options | `Match System` · `Light` · `Dark` |
| Style options | `Superhuman` · `Classic` |
| Old picker options | `Snow` · `Carbon` · `Match macOS` / `Match Windows` / `Match operating system` |
| Old picker footer | `The Carbon theme can help reduce eyestrain and is best used in low light conditions.` |
| Cmd-k titles | `Set Theme: Snow` · `Set Theme: Carbon` · `Set Theme: Light` · `Set Theme: Dark` · `Set Theme: Match macOS` / `…Windows` / `…operating system` · `Set Theme Style: Superhuman` · `Set Theme Style: Classic` |
| Cmd-k aliases | `Enable Snow Theme` · `Enable Light Theme` · `Enable Light Mode` · `Disable Carbon Theme` · `Disable Dark Theme` · `Disable Dark Mode` · `Enable Carbon Theme` · `Enable Dark Theme` · `Enable Dark Mode` · `Disable Light Theme` · `Set Theme: Match Device` · `Set Theme: Match OS` |
| Cmd-k `THEME_SETTINGS` (opens settings) | title `Theme Settings` · aliases `Appearance Settings` · `Set Theme Style` |
| Developer cmd-k titles (flag `DEV_COMMANDS`) | `Developer: Toggle Theme (Carbon/Snow)` · `Developer: Toggle Theme Same Tone (Light/Snow, Dark/Carbon)` · `Developer: Baseline Grid` · `Developer: Change CMD+K Font: Operator` · `Developer: Change CMD+K Font: SuperSans` · `Developer: Change CMD+K Font: SuperSans Mono` · `Developer: Reset CMD+K Font` |
| Shortcuts-help, developer section | `Toggle Theme` (`control t` / `alt t`) · `Baseline Grid` (`control g` / `alt g`) |
| Toasts / notifications | `Switched to theme: Snow` / `Carbon` / `Light` / `Dark` · `Theme updated from LaunchDarkly - <value>` (employees only) · `Animated Images Disabled` · `Animated Images Enabled` · `Baseline visualizer activated! You can turn it off with CTRL+G.` |
| Motion | `Inbox Zero: Enable Animated Images` / `Inbox Zero: Disable Animated Images` · `Reduce Motion` · `Allow Motion` · `Disable Motion` · `Enable Motion` |

---

## 7. Implementation notes for the clone

1. **Load `tokens.css` first**, unmodified. It preserves source order, which matters: `:root` appears in the Origin dark block (L1557) *and* light block (L1953) *and* both legacy-origin blocks; the last `:root` block in source wins for unscoped lookups (light), while `[data-origin-mode=dark]` scoping flips to dark. Keep `body[data-origin-theme="superhuman"][data-origin-mode]` set at all times.
2. **Body contract**: implement `applyTheme(setting)` exactly as §4.1 "Apply" (strip `Theme-*`, add computed class + companion `Theme-snow`/`Theme-carbon`, set `data-origin-mode`). Write `<email>:theme` to localStorage and read it in the HTML loader to set classes before React mounts.
3. **Pick Superhuman generation as default** (`light`/`dark`/`origin-auto`). Classic can be a later add-on; if omitted, still add the companion `.Theme-snow`/`.Theme-carbon` classes because many dark overrides are written as `@media screen { .Theme-carbon … }`.
4. **Typography**: self-host all 29 faces (23 files) with the exact `@font-face` descriptors (`font-display: block`; `format("truetype")` is harmless; `emoji-flag-fallbacks` has neither). UI font = SuperMailSans stack under Superhuman themes, Adelle stack under Classic; **command palette = `Superhuman Operator Mono Book`** (pre-warm it with a hidden `.preloadMono` node); Origin-built components = `Super Sans VF` through `--origin-font-family-sans-default`. Reproduce the responsive root `font-size` ladder (18 / 17 / 15 / 13.5 / 12 / 10px by viewport width, §3.1) if you keep any rem-based sizes; Origin tokens are px. Implement the `@media (max-resolution: 1dppx)` `+1px / .005em` bump as a Sass mixin applied to every text size.
5. **Radius**: honour the `--origin-radius-small: 4px !important` override — component specs that say `radius-small` mean 4px, not 6px.
6. **Elevation**: use `--origin-elevation-*` for Origin components; the dark values are opaque `#141413` shadows (no alpha) by design.
7. **Popovers/tooltips/toasts** render inside a `data-origin-mode="dark"` scope in both themes.
8. **Electron**: set `BrowserWindow`/`WebContentsView` `backgroundColor` to `#FFFFFF` / `#292827` (and `#27292D` if Classic Carbon is kept) whenever the active account theme changes; tab bar height 41px (`--native-tabbar-height = round(41/zoom)`).
9. **Selection colour** must come from `--origin-color-text-selection-default`; set `::selection` globally.
10. **Scrollbars**: 12px overlay-style thumb with 2px transparent inset border, `radius 100px`, colour `border-base-subdued`; fade via a registered `@property --scroll-opacity`.
11. **Reduced motion**: respect both the OS media query and the `reduceMotion` setting.
12. **GDS tokens** (`--color-*`, `--space-*`, `--radius-*`, `--font-stack-*`) are only needed if Superhuman Go is ported; otherwise omit to avoid name collisions with your own tokens.

---

## 8. Open questions

Resolved during review (details in the Review log below): former items 1 (`cR.CZt` = 864e5 ms), 2 (`ENABLE_DARK_THEME` / `ENABLE_LIGHT_THEME` ids, aliases, gating), 3 (`Super Sans VF` **is** used by Origin core components in the main app; the Adelle/SuperMailSans remap is scoped to `.AssistantHost [data-origin-theme]` only), 4 (`--origin-font-family-sans-secondary` is undefined for the superhuman theme, so `.origin-heading` inherits the surrounding font — confirmed from CSS; whether that is intended cannot be read from source) and 7 (`setZoomFactorEffects` at page.js L200562–200564 always runs at boot — with `NativeApi.getZoomFactor()` + `onZoomFactorChange`, or `setZoomFactorEffects(1)` in the browser — so `--native-tabbar-height` is set to `41px` / `round(41/zoom)px` before React mounts and the `$default-native-tab-bar-height` literal is never observable; without JS the invalid value would make `margin-top` / `height` fall back to `0` / `auto`).

Still open:

1. Account colour names/values for the main app sidebar (as opposed to the tab bar dots) belong to the accounts subsystem; the Classic/Superhuman pairs in §3.15 come only from the tab bar stylesheet.
2. The settings-sync endpoint that persists `theme` server-side is not identified here (see settings subsystem spec). The background worker receives it through `portal.invoke("backgroundSettings", "set", ["theme", …])` only on the demo-account path seen so far.
3. `.Theme-carbon .ThemePicker` keeps light-theme text/background colours (§4.3). Bug or intent is not decidable from source.
4. `getSystemThemePreference()` / `getOriginSystemThemePreference()` (used by `ThemeStorage.getComputedTheme`) were not read; assumed to be the same `matchMedia('(prefers-color-scheme: dark)')` check used by `Main.updateTheme`.
5. The `legacy` / `origin` app-icon assets selected by `NativeApi.updateAppIcon` (flag `ORIGIN_APP_ICON = "match-theme"`) belong to the Electron shell spec.

---

## Review log

Reviewer pass against `_extracted/` (build 38dcdc18d91b0a52a609). Method: `grep -n` + `sed -n` windows on `pretty/web_style.page.css`, `pretty/web_38dcdc18d91b0a52a609.page.js`, `pretty/electron_main.js`, `pretty/electron_index.js`; `python3 -I` for counts and for diffing `tokens.css` against the stylesheet.

### Claims checked (46)

Confirmed as written (38): stylesheet length 228,104; 29 `@font-face` at L14869–15073 and every file hash/weight/style; `Super Sans VF` face L14954; Origin primitive palette samples (neutral 0/100, purple 60, blue 40, green 80, red 60, yellow 40, orange 60, mulberry 60, gold-pro 40, purple-enterprise 10) in both L1557 and L1953 blocks; elevation tokens light/dark (L1939–1945 / L2335–2341); space scale incl. `quarter` 1px, `space-40` 160px, semantic `x-small` 6, `x-6xlarge` 64, `y-3xsmall` 1, `shortcut-gap-medium` 6; radius 6/10/12, `button-small` 8, `button-xlarge` 12, `radius-25` 100px, `--origin-radius-small: 4px !important` (L8038–8039), legacy-origin radius set (L8234–8240); control sizes 30/34/40/44/52 (L3260); z-index `bottom -100`, `top 99999`, `modal/popover/tooltip 1000/1010/1020`; mail palette = 225 vars (25 hues × 9 steps) + `--origin-neutral-15` at L7808–8036, spot values red-90/40/10, storm-90, cobalt-90, olive-90, steel-90, pewter-40, charcoal-10; 22 semantic colour tokens (base + `.Theme-light`/`.Theme-dark` override blocks at L8043 / L8092) incl. `border-base-default`, `border-focus-default`, `link-text-primary`, `text-selection-default`, `text-critical-default`, `tooltip-background-default`, `select-fill-default`, `actions-draft/-reject`, `icon-guest`; AI gradient trio (L100661–100672); type-scale, line-height, paragraph, weight and letter-spacing tokens (L1505–1552); font-family tokens; `::selection` L3328; Origin dropdown scrollbar L3888; `@property --scroll-opacity`; motion tokens (accordion/multiselect 300ms `cubic-bezier(0.87,0,0.13,1)`, `--origin-duration` 1.2s, `--origin-animation-duration` .2s, bulk-actions .2s); `Main.updateTheme` body-class matrix (L431275–431296); transition table (L272085); `ThemeProvider` (L178410); `ThemeStorage` key `<email>:theme`; `DEFAULT_NATIVE_TAB_BAR_HEIGHT` 41 / `TAB_BAR_HEIGHT` 41 / `round(41/zoom)` (L200562); Electron window colours `#27292D` / `#292827` / `#FFFFFF` (main L8218–8222, index L9459); `.TabBar` / `.Tabs` / `.Tabs-Windows` / `.Tabs-item` CSS and all 24 account-dot colours; label palette (default→cobalt, preset0→orange, `e09f81`→cinnamon, 118 hex classes); Classic label palette (`#b0bdd1`, text `#fff` Snow / `rgb(39,41,45)` Carbon); calendar tokens 625 per theme and the 25-hue list; font-stack counts 1,009 + 1,009; low-DPI idiom (1,062) and `-webkit-font-smoothing` (1,042) counts; Classic palette frequencies (`#aeb1dd` 561, `#27292d` 391, `#f2f4fa` 60, `#363a40` 34, `#464b53` 49, `#46494e` 6); ThemePicker layout/label/checked/hover values (L184133–184283); `a.keyboard-focused` incl. Classic `#aeb1dd` / `-1px` (L15194–15217); `color-scheme: dark` only at L197286; `--origin-color-fallback` never declared; legacy cmd-k commands and aliases (L348169–348212); reduced-motion aliases; `MigratedIcon`/`MigratedSpinner` predicate; `.origin-token-typography-*` computed sizes; `font-feature-settings` values; `tokens.json` spot values (light/dark base tokens, override block, mail palette, fonts, control sizes).

### Corrections made (8 wrong claims + 2 precision fixes)

1. §3.1 — root `font-size` is **not** a flat 18px: media-query ladder 18 / 17 / 15 / 13.5 / 12 / 10px at ≤9999 / 1680 / 1440 / 1280 / 1152 / 1024px, plus `html.hasPoppedOutDraft` 13 / 11 / 10 / 10px (L27668–27705). Added `.isElectronNativeWithoutBackdrop body` and `html:has(.PublicThread)` rules.
2. §3.11 — `emoji-flag-fallbacks` has **no** `font-display` and **no** `format()`; "all faces block / all truetype" was wrong.
3. §3.11 — `Superhuman Operator Mono Book` is the **command-palette** font (`.Command-*`, `.Dropdown-button`, `.Dropdown-menu-item-text`, `.preloadMono`), not the `.Key` font; `.Key-inner` uses the UI sans at 12px. Font-face role and font-stack table fixed.
4. §3.8 — Classic calendar tokens are **not** `legacy-calendar-*`; they reuse `--origin-calendar-color-H-*` on `:root,:host,….Theme-legacy-origin.Theme-{dark,light}` with an extra `-token` var and no `-swatch`.
5. §4.2 — the Light/Dark commands are `ENABLE_DARK_THEME` / `ENABLE_LIGHT_THEME` (L348080 / L348097) with aliases `Enable Dark Theme, Enable Dark Mode, Disable Light Theme` / `Enable Light Theme, Enable Light Mode, Disable Dark Theme`; `Toggle Theme` is not an alias. Gating condition for the whole Origin branch is the `ORIGIN_COLORS` flag.
6. §4.2 — "no keyboard shortcut for theme switching" was wrong: developer shortcuts `ctralt+t` (`DEVELOPER_TOGGLE_THEME`, `ToggleThemeAction`) and `ctrl+shift+t` (`DEVELOPER_TOGGLE_THEME_SAME_TONE`, `ToggleSameToneThemeAction`) exist under flag `DEV_COMMANDS` (L431846); `Toggle Theme` is their shortcuts-help label.
7. §6 — `Toggle Theme`, `Set Theme Style`, `Theme Settings`, `Appearance Settings` were listed as cmd-k aliases; `Theme Settings` is the `THEME_SETTINGS` command title with aliases `Appearance Settings` / `Set Theme Style` (L346960); `Toggle Theme` moved to the shortcuts-help row.
8. `tokens.css` — 8 of 25 block headers had an inconsistent format or wrong end line (`L8233-8336`, `L9100-9196`, `L9209-9955`, `L100669-100673`, `L118257-118431`, `L127953-128351`, three headers lacked the file name). Every block re-diffed: 25 blocks, 0 mismatches. Header-table line count 5,301 → 5,303.
9. §4.4 — `--origin-color-fallback` usage count 150+ → 1,330 occurrences, 0 declarations.
10. §2.2 — `ThemeSettings` class is at L385106 (L385091 is the Moon icon component); added the `ORIGIN_COLORS` switch between new/old picker (L385260).

### Gaps filled

- §2.1: body/html modifier classes `body.griddy` (baseline grid, `localStorage.developerBaselineGrid`), `body.hide-tooltip`, `body.isAiDisclaimerBannerVisible`, `html.hasPoppedOutDraft`, `html:has(.PublicThread)`.
- §3.5: flagged the Grammarly-theme look-alike blocks (`--origin-size-control-*` 24/32/40/48/52 at L3313, radius 4/6/8 at L2373, `#3e6cf4` palette at L2484/L2852) so they are not mistaken for Superhuman values.
- §3.11: `COMMAND_K_FONT` flag → `.Command-font-supersans` / `.Command-font-supersans-mono` rules and the four developer font commands; `.preloadMono` and the origin of the `-0.0225em` / `-0.01em` letter-spacings; `.origin-heading` definition; which Origin core rules consume `--origin-font-family-sans-default` (and therefore render Super Sans VF); the `.AssistantHost [data-origin-theme]` remap scope.
- §4.1: `SetThemeAction` internals (profiler payload, conditional `themeLastChangedUnixMS` write, `ORIGIN_APP_ICON` → `NativeApi.updateAppIcon`), `ToggleThemeAction` / `ToggleSameToneThemeAction`, `ThemeStorage` method behaviour, `CommitSettingsToTreeAction` → `NativeApi.setAccount({theme,…})`, background-worker `backgroundSettings.set(["theme"])`, LaunchDarkly migration cooldown 24 h and employee notification, `MigratedIcon` / `MigratedSpinner` line refs.
- §4.3: `.ThemePicker-superhuman-icon` / `.ThemePicker-classic-icon` gradients and geometry, hidden radio input, span weight/line-height, the Classic-Carbon light-colour quirk, and the legacy picker classes from `css_classes.txt` that had no styles in the spec: `.Theme-subheader` (L38019), `.Theme-Label` (L38024), `.Theme-footer` (L38028).
- §4.4: components that pin a theme class locally (`McpAuthLayout`, `OutOfOfficeReplyDialog`, `MicrosoftSignatureSettings-dialog`, `Collaborator-guest-tag`), how `.ForceSnowTheme` is applied and guarded, and the Classic subtree token re-mapping pattern (`.CalendarSettings-options`, L79233).
- §6: developer command titles, shortcuts-help labels, and toast strings (`Switched to theme: …`, `Theme updated from LaunchDarkly - …`, `Animated Images Enabled/Disabled`, baseline-visualizer notice).
- §7: implementation note 4 updated for the responsive rem ladder, the command-palette font, and Super Sans VF.
- `index/css_classes.txt` coverage: all 14 subsystem classes (`ForceSnowTheme`, `Theme-carbon`, `Theme-dark`, `Theme-footer`, `Theme-Label`, `Theme-legacy-origin`, `Theme-light`, `Theme-snow`, `Theme-subheader`, `ThemePicker`, `ThemePicker-classic-icon`, `ThemePicker-column`, `ThemePicker-Label`, `ThemePicker-superhuman-icon`) now have styles and roles. `index/ui_strings.txt` theme/motion strings all placed; `index/key_combos.txt` has no theme combo beyond `ctrl+shift+t` (now documented).

### Remaining open questions

See §8 (5 items): sidebar account colours (accounts spec), server-side settings endpoint (settings spec), whether the Classic-Carbon ThemePicker light colours are intentional, the bodies of `getSystemThemePreference` / `getOriginSystemThemePreference`, and the Electron app-icon assets behind `ORIGIN_APP_ICON`.
