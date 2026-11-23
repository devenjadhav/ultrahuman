# Ultrahuman UI

Private React 18 design system for the mail renderer. The reference build is `38dcdc18d91b0a52a609`. All runtime assets are local.

## Run and review

From the workspace root, run `npm install` and then `npm run preview:dev -w @ultrahuman/ui`. Open http://localhost:5174. Each preview column has its own document so that body selectors, portals, responsive rems and low-DPI rules run normally. The switcher expands an individual theme. Direct links such as `/?theme=carbon` show one theme.

- `npm run typecheck -w @ultrahuman/ui` checks the library, preview and tests.
- `npm test -w @ultrahuman/ui` runs the jsdom interaction suite and renders the generated catalog.
- `npm run screenshots -w @ultrahuman/ui` starts an independent Vite server, captures the comparison and four full-height Chromium PNGs under `.screenshots/`, and shuts down. Install the browser once with `npx playwright install chromium`.

## Styles and themes

Import the stylesheet once in the renderer entry point. It includes the complete verbatim token blocks first, all local font faces, the responsive app reset, motion, component rules and a small set of interaction styles.

```tsx
import '@ultrahuman/ui/styles.css'
import {applyTheme, readThemeSetting, ThemeProvider, Button, IconArchive, tokens} from '@ultrahuman/ui'

const email = 'reader@example.test'
const setting = readThemeSetting(email)
applyTheme(setting) // before mounting React, when body exists
const app = <ThemeProvider email={email} setting={setting}>
  <Button icon={<IconArchive size={16} />}>Archive</Button>
</ThemeProvider>
const textColor = tokens.color.textBaseDefault
```

`applyTheme(setting, root?, options?)` returns a media-listener cleanup function. Reapplying to the same root replaces the subscription and preserves unrelated classes. Pass a Document or HTMLElement. `ThemeProvider` uses the document body by default. Its `setting` prop can be changed by account settings. With an email, a supplied setting is cached under `<email>:theme`. `useTheme()` returns the raw setting and computed theme. The optional `legacyOrigin` flag mirrors the ORIGIN_SNOW bridge. `reduceMotion` and the OS reduced-motion query suppress animation.

| Setting | Computed body classes | Origin mode |
|---|---|---|
| snow | Theme-snow | light |
| carbon | Theme-carbon | dark |
| auto | Theme-snow / Theme-carbon | OS |
| light | Theme-light Theme-snow | light |
| dark | Theme-dark Theme-carbon | dark |
| origin-auto | Light / dark class pair | OS |

Every row sets `data-origin-theme="superhuman"`. Tooltips, generic menu popovers and the queued toast stack carry the dark Origin scope, including in light themes. The shell owns `html.isBrowser`, `html.isDesktop`, native zoom and account synchronization. Spec 02 §§2.1, 3.1–3.13, 4.1 and spec 01 §§3.1–3.4 describe the contract. The `@ultrahuman/ui/theme`, `/tokens` and `/icons` entry points can be imported independently.

## Primitive API

All components below are named exports. Buttons, input fields, text areas, checkboxes and switches forward refs. Native form props use normal React conventions, including `checked`, `defaultChecked`, `disabled` and `onChange`.

| Component | API and behavior | Reference |
|---|---|---|
| Button, IconButton | Button variants primary, secondary, ghost, destructive, tertiary. Sizes small through xlarge, optional icon and loading state. IconButton takes an accessible label. | Origin button CSS L3332 onward, 02 §3.3 |
| Key, Keys | Key accepts children, pressed and variant. Keys takes a shortcut string and optional platform. Both use the original Key-inner markup. The sequence label and per-platform key names come from core. | Page JS L205127–205178, 02 §3.11, 06 |
| Tooltip | Wrap a trigger with content, shortcut, placement and delay. Default hover delay 150ms. Focus and pointer activation, Escape dismissal, viewport pinning and dark token scope. | CSS L17035 onward, 02 §4.1 |
| Dialog, ConfirmationDialog | Controlled open, title, children, footer, onClose, size and optional portal container. The most recent panel traps focus. Escape closes it and restores focus. Mod+Enter activates its primary action. ConfirmationDialog adds confirmLabel, cancelLabel and onConfirm. | CSS L36606 onward, JS L294053 onward |
| Overlay | Controlled open, children, darker, onClose and optional container. Backdrop clicks close, children receive ordinary events. 200ms opacity transition and 250ms exit lifetime. | 01 §4, CSS L23229 onward |
| MessageBar | Inline 32px status row with optional title, color, duration, onClose and onUndo. A zero duration persists. | 01 §3.14, CSS L17358 |
| MessageBarProvider, useMessageBar | Enqueue the same props with the function returned by the hook. maxVisible controls how many timers can run at once. Countdown pauses on hover or keyboard focus. Undo removes the entry and promotes the next one. | 01 §§3.14, 3.16 and requested queue behavior |
| Notification | children, type, optional progress, actions and onClose. Render inside NotificationsStack for the app-shell position. | 01 §3.14, CSS L187507 onward |
| Nudge | Sidebar card with optional title, action and onClose. Actions have label and onClick. | CSS L207840 onward, 12 §2 |
| Alert | title, body children, actions, wide. May be placed in Overlay. | CSS L141666 onward |
| GenericList | options, value, onSelect, onClose, title and accessible label. Each option has value, label, optional section, content and disabled. Supports arrows, Home, End, Enter, Space, Escape and type-ahead. | CSS L170357 onward, JS L374227 onward |
| Dropdown, GenericDropdown, DropdownSelector | Same controlled option model, plus disabled and placeholder. Menus close on selection, outside click, blur or Escape. GenericDropdown supports selectedValues, onClear and multiSelectSeparator. | CSS L143734, L83501, L22875, JS L296561 onward |
| Input, TextArea, Checkbox, Toggle | Native field props and optional label. Input and Toggle accept four sizes. Checkbox uses the three original medium–xlarge sizes. Toggle exposes role=switch. | Origin text-field, text-area, checkbox and switch CSS |
| RadioOption, PrimaryOption, SecondaryOption | Native radio props, label and optional description. Group by sharing a name. | CssRadioButton CSS L23432 and option classes in upgrade dialogs |
| Avatar | Mail contact avatar. Default 56px silhouette. Small is 20px. Pass src, email/name, fallback.initial, size, isSquare, isComment, memberSince, crmBadgeType, crmProfileLink, responseStatus, or showStatusBadge. Initial configuration accepts width, fontSize, fontOffsetY, backgroundColor and textColor. | 12 §§2.2, 3.9, 4.8 |
| OriginAvatar | Origin small/medium/large or numeric size, name, src, initials override, square and color. Origin uses the first and last Unicode initials with a seven-hue FNV-1a hash. Mail Avatar uses the first UTF-16 character and the 12-color account palette. | JS L173670–173791, CSS L4240 onward |
| Spinner, Skeleton | Spinner takes size and accessible label. Skeleton takes width, height and circle. | Origin circular loader and skeleton CSS, 02 §3.13 |
| Divider, Badge | GenericList divider rule. Origin badge supports blue, red, yellow and transparent. | GenericList and origin-badge CSS |

## Reproduction and evidence

- `src/styles/tokens.css` matches the source token file byte for byte. `node scripts/generate-tokens.mjs [tokens.json]` generates typed variable references. The non-Origin token buckets remain available in CSS.
- `node scripts/extract-styles.mjs [pretty-css]` selects original primitive selectors with their media queries, support conditions and cascade order, and collects the global keyframes.
- `node scripts/extract-icons.mjs [pretty-page-js]` parses the bundle as syntax, without running it. It handles createElement and JSX-runtime forms. Each generated TSX has the original view box, decorative accessibility, sizing via `size`, and scoped IDs for gradients and masks. Single-color glyphs inherit currentColor. Multicolor assets retain their paints.
- [Icon catalog](src/icons/CATALOG.md) lists 711 distinct SVGs and every matching bundle line, including additional legacy and assistant art. The final paragraph lists runtime-driven calls omitted from static extraction. A static component represents the default geometry when its source branches on runtime props. Extraction preserves static SVG attributes and groups. It does not reconstruct arbitrary JavaScript rendering logic.
- [Preview](preview/main.tsx) exercises the exported primitives in four independent theme roots. Browser checks cover dialog focus restoration, dropdown selection, queued Undo, local font loading and screenshot generation. No original application screenshots were supplied for pixel-by-pixel comparison.

## Integration decisions

- Caller-provided photo URLs keep contact lookup and authentication in the renderer's data layer. Failed photos keep the local fallback.
- The mail status bar and floating notification are distinct source surfaces. The queue adds the requested timed Undo workflow to the status-bar API. GenericList keyboard navigation and the scoped focus manager are local implementations.
- The shell can provide the modal portal container. Without one, Overlay portals to the document body. Screenshots use the browser rem scale for each viewport.
- No core additions. The project-level lockfile is outside this branch's package ownership. The integrator should regenerate it with `npm install` after merging workspace manifests.
- The 23 bundled font files serve 29 original font faces. These are proprietary Superhuman fonts, included for personal local use only. They are not redistributable.
