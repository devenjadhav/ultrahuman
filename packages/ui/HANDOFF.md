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

`syncEmailFonts(frame)` shares the registered email and emoji faces with a same-origin reading or editing frame and applies the resolved mail font stack. Call it after frame load and when the theme changes.

| Setting | Computed body classes | Origin mode |
|---|---|---|
| snow | Theme-snow | light |
| carbon | Theme-carbon | dark |
| auto | Theme-snow / Theme-carbon | OS |
| light | Theme-light Theme-snow | light |
| dark | Theme-dark Theme-carbon | dark |
| origin-auto | Light / dark class pair | OS |

Every row sets `data-origin-theme="superhuman"`. Tooltips and queued toasts carry dark Origin attributes. GenericDropdown defaults to the adaptive menu surface specified in 16 §3.8. Set popoverMode="dark" to force dark tokens. The shell owns `html.isBrowser`, `html.isDesktop`, native zoom and account synchronization. Spec 02 §§2.1, 3.1–3.13, 4.1 and spec 01 §§3.1–3.4 describe the contract. The `@ultrahuman/ui/theme`, `/tokens` and `/icons` entry points can be imported independently.

## Primitive API

All components below are named exports. Buttons, input fields, text areas, checkboxes and switches forward refs. Native form props use normal React conventions, including `checked`, `defaultChecked`, `disabled` and `onChange`.

| Component | API and behavior | Reference |
|---|---|---|
| Button, IconButton | Button variants primary, secondary, ghost, destructive, tertiary. Sizes small through xlarge, optional icon and loading state. IconButton takes an accessible label. | 16 §3.9 |
| Key, Keys | Key accepts children, pressed and variant. Keys takes a shortcut string and optional platform. Both use the original Key-inner markup. The sequence label and per-platform key names come from core. Key also reproduces the original lowercase i and special-key labels. | 16 §§2.8, 3.6 |
| Tooltip | Wrap a trigger with content, shortcut, placement and delay. Hover intent uses a 7px threshold per 100ms sample. Default leave delay is 150ms. Focus and pointer activation, Escape dismissal, viewport pinning and dark token scope. | 16 §§3.6, 4.5 |
| Dialog, ConfirmationDialog | Controlled open, title, children, footer, tag, onClose, onEscape, onBackdropClick, size and optional portal container. Supports a two-pane preview, offline chrome, back button and variant="origin". The most recent panel traps focus. Escape closes it and restores focus. Mod+Enter activates its primary action. ConfirmationDialog adds confirmLabel, cancelLabel and onConfirm. | 16 §§2.3, 3.1–3.2, 3.13, 4.1 |
| Overlay | Controlled open, children, darker, onClose and optional container. Backdrop clicks close, children receive ordinary events. 200ms opacity transition and 250ms exit lifetime. | 16 §§2.1–2.2, 3.13–3.14 |
| MessageBar | Inline 32px status row with optional title, color, duration, onClose and onUndo. A zero duration persists. | 16 §§3.5, 4.6 |
| MessageBarProvider, useMessageBar | Enqueue the same props with the function returned by the hook. Queued messages use Notification chrome. Enable undoKeys in mail regions to handle Z or Mod+Z. maxVisible controls how many timers can run at once. Countdown pauses on hover or keyboard focus. Undo removes the entry and promotes the next one. | 16 §§3.4, 4.3 |
| Notification | children, type, optional progress, actions and onClose. autoHide gives 8s visible plus a 2s fade. Hover cancels the fade and leaving restarts the dwell. The queue supplies the app-shell position. | 16 §§2.5, 3.4, 4.3 |
| Nudge | Sidebar card with optional title, action and onClose. Actions have label and onClick. | 16 §§3.7, 4.7 |
| Alert | Modal alertdialog with controlled open, onClose, text, children, actions, tag, image, subtext, scrollable and wide. Arrows cycle actions in visual order, Tab includes data-alert-tab-stop content, Escape honors preventDismiss and esc actions. easyCopy supports Mod+C. | 16 §§2.4, 3.3, 4.2 |
| GenericList | options, value, onSelect, onClose, title and accessible label. Each option has value, label, optional section, content, hasDivider, className and disabled. Supports arrows, Home, End, Enter, Space, Escape and type-ahead. | 16 §§3.8, 4.9 |
| Dropdown, GenericDropdown, DropdownSelector | Same controlled option model, plus disabled and placeholder. Menus close on selection, outside click, blur or Escape. GenericDropdown supports selectedValues, onClear and multiSelectSeparator. | 16 §§3.8, 4.8–4.9 |
| Input, TextArea, Checkbox, Toggle | Native field props and optional label. Classic renders the original Checkbox mark and SliderContainer switch. Origin renders the native CSS checkbox and SVG switch. Input supports appearance="dialog". Input and Origin Toggle accept four sizes. Checkbox uses the three original medium–xlarge sizes. Toggle exposes role=switch. | 16 §§3.10, 4.10 |
| RadioOption, PrimaryOption, SecondaryOption | RadioOption takes native radio props, label and description. PrimaryOption and SecondaryOption are the UpgradeTierDialog plan cards. They take label, price, badge, children and an optional action. | 16 §§3.10, 3.12 |
| Avatar | Mail contact avatar. Default 56px silhouette. Small is 20px. Pass src, email/name, fallback.initial, size, isSquare, isComment, memberSince, crmBadgeType, crmProfileLink, responseStatus, or showStatusBadge. Initial configuration accepts width, fontSize, fontOffsetY, backgroundColor and textColor. | 12 §§2.2, 3.9, 4.8 |
| OriginAvatar | Origin small/medium/large or numeric size, name, src, initials override, square and color. Origin uses the first and last Unicode initials with a seven-hue FNV-1a hash. Mail Avatar uses the first UTF-16 character and the 12-color account palette. | JS L173670–173791, CSS L4240 onward |
| Spinner, Skeleton | Spinner takes size and accessible label. Skeleton takes width, height and circle. | 16 §3.11 |
| Divider, Badge | GenericList divider rule, used within the list. Origin badge supports blue, red, yellow and transparent. | 16 §3.8 and Origin badge CSS |

The web client also uses `ActionMenu` for calendar commands, `HintTooltip` for keyboard teaching hints and `QueuedMessage` for controlled toasts. Their layer, focus and lifetime contracts are described in the [web adoption handoff](../../apps/web/UI-ADOPTION-HANDOFF.md).

## Reproduction and evidence

- `src/styles/tokens.css` preserves the source token declarations. The four classic mail/calendar buckets also match the Snow and Carbon body selectors used by the shell. `node scripts/generate-tokens.mjs [tokens.json]` generates typed variable references. The non-Origin token buckets remain available in CSS.
- `node scripts/extract-styles.mjs [pretty-css]` selects original primitive selectors with their media queries, support conditions and cascade order, and collects the global keyframes.
- `node scripts/extract-icons.mjs [pretty-page-js]` parses the bundle as syntax, without running it. It handles createElement and JSX-runtime forms. Each generated TSX has the original view box, decorative accessibility, sizing via `size`, and scoped IDs for gradients and masks. Single-color glyphs inherit currentColor. Multicolor assets retain their paints.
- [Icon catalog](src/icons/CATALOG.md) lists 711 distinct SVGs and every matching bundle line, including additional legacy and assistant art. The final paragraph lists runtime-driven calls omitted from static extraction. A static component represents the default geometry when its source branches on runtime props. Extraction preserves static SVG attributes and groups. It does not reconstruct arbitrary JavaScript rendering logic.
- [Preview](preview/main.tsx) exercises the exported primitives in four independent theme roots. Browser checks cover dialog focus restoration, dropdown selection, queued Undo, local font loading and screenshot generation. No original application screenshots were supplied for pixel-by-pixel comparison.

## Integration decisions

- Caller-provided photo URLs keep contact lookup and authentication in the renderer's data layer. Failed photos keep the local fallback.
- Inline banners retain MessageBar chrome. The queue uses bottom-left Notification cards with an eight-second default countdown, a configurable visible count and remaining-time pause. Standalone Notification also implements the source restart-on-leave and two-second fade through autoHide. GenericList keyboard navigation and the scoped focus manager are local implementations.
- The shell can provide the modal portal container. By default it uses LayerTarget-modal under the body. The 15 portal targets follow spec 16 §2.1. Tooltips use LayerTarget-tethered. Dropdowns inside a dialog stay within its focus boundary. Screenshots use the browser rem scale for each viewport.
- Mail dialogs default to 550px. The small/large convenience widths use the 340px compact / 582px wide surface measurements. Origin modals use their separate 480px and 640px widths. The mail preview grid uses a 400px first column and 1080px maximum width.
- The UI package supplies chrome and keyboard handling. Feature-specific marketing artwork, native dimming IPC, settings persistence for nudges and the app command dispatcher belong to their owning integrations. With an explicit src the avatar uses a detached image preloader. The spec 12 silhouette color-mix uses an explicit sRGB color space for Chromium.
- No core additions. The project-level lockfile is outside this branch's package ownership. The integrator should regenerate it with `npm install` after merging workspace manifests.
- The 23 bundled font files serve 29 original font faces. These are proprietary Superhuman fonts, included for personal local use only. They are not redistributable.
