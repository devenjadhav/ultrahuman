# UI adoption handoff

The mail shell and eight standalone previews now use `@ultrahuman/ui` for typography, tokens, icons and shared controls. The branch includes the settings/onboarding and calendar merges through `9c4289c`. The fidelity audit records the measured geometry, before/after states and limits of the comparison. [Fidelity audit and screenshots](../../docs/FIDELITY-AUDIT.md)

## Changes by surface

| Owner | Adoption and preserved behavior |
| --- | --- |
| Shell | The renderer entry imports `@ultrahuman/ui/styles.css` once. The active account contains a single MessageBarProvider. Shell portals use the public kit layer targets. The persistent offline banner stays in the shell. Switching accounts disposes the old account's transient messages. |
| Thread list and split inbox | Shared Avatar in the account preview, catalog icons for row actions, shared split and row tooltips, kit dialogs and queued Undo and error messages. Restored the missing Carbon selectors from the extracted CSS. Virtualization, row targets, selection and arrival/departure animations stay with the list. |
| Reader | Shared avatars, badge graphics, Key, Tooltip, GenericList, Dialog and feedback. The attachment viewer uses the kit overlay and focus trap with its full-screen geometry. The reader gets its appearance from the theme context and reveals the header gradient on scroll. |
| Compose | Shared avatars, catalog artwork, sender DropdownSelector, shortcut Key and Tooltip, alert and modal presentation, teaching hint and postponed-send notification. The sender still participates in compose focus traversal. The rich editor and read-only message body use the same registered email fonts. |
| Commands, shortcuts and hints | Shared Key chips, registry glyphs, confirmation and tooltip presentation. The command key adapter owns platform-specific labels, and the teaching-hint controller owns timing and dismissal. The palette keeps its suggestion tree and keyboard engine. |
| Search | Shared search glyphs, preview stylesheet and theme ownership. Query editing, highlighted ranges and search history remain feature logic. |
| Contacts | Shared Avatar with image loading, initials, silhouette and badges. The contacts barrel preserves its Avatar/helper exports. Picker and social icons come from the catalog. Contact text inherits the host theme’s font. |
| Settings and onboarding | Replaced preview tokens, fonts and icon drawings. Dialog and Toggle adapters retain the feature signatures and delegate to the kit. Theme choices update the shell appearance preference, apply the kit theme and notify the native host. Login and setup use shared glyphs and preview styling. |
| Calendar | Shared calendar color buckets, glyphs, 20 px attendee avatars and RSVP badges. Event details and the toolbar share the kit ActionMenu. The week menu uses the calendar tether layer. Event popups use the kit Overlay and focus trap with feature-owned anchor geometry. |

The stylesheet entry replaces seven local token files and the duplicate preview font files. Compose also used to discover a token stylesheet at runtime. Every preview now imports the public stylesheet directly. Production components rely on their host's import.

## Public interfaces and implementation decisions

- Existing exported feature components keep their required props. The optional `ListViewProps.externalErrorFeedback` tells an embedding shell to render shared transport errors once. Standalone lists retain their own error presentation. Specs and tests now address the kit's accessible dialog, option and menuitem roles.
- `layerTarget(name, document?)` is a public kit export. `QueuedMessage` lets a feature control the lifetime and actions of a notification in the active queue. `useMessageBar()` returns an enqueue function whose handle has `update(props)` and `remove()`. A message may specify `type`, `actions`, `dismissible` and an absolute `expiresAt`. Modifier-backed Undo honors that deadline even if the notification is hovered or waiting in the queue. The mailbox previews that produce transient feedback mount a provider too.
- Dropdown controls accept `triggerRef`, `triggerProps`, `openOnFocus` and `commandKeys`. The calendar's `ActionMenu` accepts a trigger, named actions, an optional layer and optional controlled open state. A menu action can keep the menu open while updating a preference. Dialogs restore focus and handle radio groups, disabled fieldsets and primary actions. `HintTooltip` supplies the timed teaching bubble's shared presentation and portal.
- `syncEmailFonts(frame)` registers the host's email and emoji FontFace objects in a same-origin iframe and applies the resolved email font stack. Reader and compose call it after frame load and when appearance changes. The reader's existing content security policy remains in force. The kit also exposes the font stylesheet as `@ultrahuman/ui/fonts.css`.
- Semantic glyph maps use explicitly named icon exports. The existing catalog covered the actions in scope. A few local sketches map to the closest existing action glyph, including clock and video. Unmapped registry commands keep the Command mark. The animated star, calendar photos and message-status sprites remain assets because they encode states or imagery. Catalog extraction added zero glyphs.
- Classic mail dialogs use the reference light sheet, including on Carbon. Light and Dark use Origin tokens. The selectors for Classic mail and calendar reuse the existing token declarations. Feature CSS retains selectors that consume theme classes. Theme class writes are owned by the kit.
- Settings/onboarding and calendar were included via their supplied previews. The shell routes still render their pre-existing placeholders. Mounting their feature controllers in the live shell changes routing and account lifecycle and belongs to the integration pass. No new backend or core types were needed.

## Verification

From the worktree root use the following commands.

```sh
npm install
npm run typecheck
npm test
npm run build -w @ultrahuman/web
npm run smoke:web -w @ultrahuman/web
npm run smoke:compose -w @ultrahuman/web
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
```

The web suite covers 181 tests and the kit suite covers 26. Root validation includes the other workspaces and their pre-existing skipped live Gmail integration test. The browser smoke checks exercise actual font loading inside both mail frames, and the queue test advances a hidden Undo past its deadline. The source guard walks component and command sources on disk and fails on local token imports, font-face declarations or new global theme definitions. It allows descendants that consume the theme.

Chromium opened all eight feature previews and exercised the integrated mail routes. The audit matrix covers Snow, Carbon, Light and Dark at 1440 × 900 and 1280 × 800. The original mail build at `eedabe2` already emitted Vite’s 500 kB chunk-size warning. The compressed main JS went from 339.13 kB to 338.75 kB and the compressed CSS went from 126.40 kB to 126.34 kB. The final build emitted only that existing warning.

## Remaining comparison limits

The visual evidence compares the implementation against spec dimensions, fonts, colors, state rules and extracted CSS. The before images show the clone before adoption. Original-client screenshots, a live provider session and native Electron window captures were unavailable. Additional coverage limits are recorded per surface in the audit. Each feature handoff retains its provider and integration follow-ups.
