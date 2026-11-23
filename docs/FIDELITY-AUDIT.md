# Mail client fidelity audit

The largest visible correction is in Carbon. The inbox used a white background and sidebar, and the reader showed light cards. The corrected inbox uses the extracted Carbon state rules, a sidebar of `rgb(24, 25, 26)`, and the Classic Adelle typeface. At both viewport sizes, seeded unread rows measure 36 px high with 13 px text, a 16 px line height and weight 700 at device pixel ratio 1. The command palette measures 680 px wide in all eight configurations.

## Evidence

Each contact sheet contains 18 browser screenshots. Read each row left to right. The mail screens come from the integrated fake mailbox at `/0/inbox`. The final four panels show the calendar week, theme picker, login and account setup from their feature previews. The sheets use reduced-size images for comparison. The separate inbox crops preserve the native CSS pixel scale.

| Viewport | Theme | Before | After | Inbox detail at 1× |
| --- | --- | --- | --- | --- |
| 1440 × 900 | Snow | [Before](audit/1440-snow-before.png) | [After](audit/1440-snow-after.png) | [Snow rows](audit/rows-snow.png) |
| 1440 × 900 | Carbon | [Before](audit/1440-carbon-before.png) | [After](audit/1440-carbon-after.png) | [Carbon rows](audit/rows-carbon.png) |
| 1440 × 900 | Light | [Before](audit/1440-light-before.png) | [After](audit/1440-light-after.png) | [Light rows](audit/rows-light.png) |
| 1440 × 900 | Dark | [Before](audit/1440-dark-before.png) | [After](audit/1440-dark-after.png) | [Dark rows](audit/rows-dark.png) |
| 1280 × 800 | Snow | [Before](audit/1280-snow-before.png) | [After](audit/1280-snow-after.png) | |
| 1280 × 800 | Carbon | [Before](audit/1280-carbon-before.png) | [After](audit/1280-carbon-after.png) | |
| 1280 × 800 | Light | [Before](audit/1280-light-before.png) | [After](audit/1280-light-after.png) | |
| 1280 × 800 | Dark | [Before](audit/1280-dark-before.png) | [After](audit/1280-dark-after.png) | |

The label-creation detail compares the former inline prompt with the shared confirmation alert at native pixel scale. [Snow](audit/create-label-snow.png) · [Carbon](audit/create-label-carbon.png) · [Light](audit/create-label-light.png) · [Dark](audit/create-label-dark.png)

## Findings

The section numbers refer to the numbered documents in the main checkout's `docs/spec/`. The raw CSS reference is `_extracted/pretty/web_style.page.css`.

| Surface | Spec section | Finding | Fixed or verified at commit | Remaining gap |
| --- | --- | --- | --- | --- |
| Shell, theme roots and scrollbars | 01 §§3.1–3.2, 3.12, 3.16, 4.9 · 02 §§3.3, 3.10–3.13 | Feature previews loaded separate fonts and token declarations. Snow and Carbon also failed to select the matching semantic color buckets. The shell and previews now load the same reset, scrollbar, font and theme styles. The responsive root is 15 px at 1440 and 13.5 px at 1280. | Fixed `3d1086b`, `70c67e7` | Chromium desktop at DPR 1. OS-native scrollbar configurations were outside the browser matrix. |
| Thread list and row states | 03 §§3.1–3.7 · 02 §3.11 | Restored missing extracted Carbon selectors for background, hover, highlight, selection, labels and row text. All four profiles now use the measured row geometry above. The Classic faces begin with Superhuman Adelle and the Origin faces begin with SuperMailSans. | Fixed `70c67e7` | Crops show the seeded inbox. Other provider-specific rows and every density variant do not have image baselines. |
| Folder and split tabs | 10 §3.1 · 17 §§3.2–3.6 | Split hover and row hints now use shared tooltips in the shell tether/tooltip layers. Selected tabs and thread labels retain their feature classes and dynamic label colors. | Fixed `70c67e7`, `0a40c5d` | The matrix shows the default split pair and seeded labels. |
| Reader and header shadow | 04 §§3.1–3.7, 3.9 | Fixed Classic cards and type inheritance. The sticky header now reveals the 8 px gradient with the specified 600 ms easing. A scrolled, expanded reader at 1280 measured an 8 × 784 px gradient at opacity 1. The same gradient was hidden at rest. Attachments retain their full-screen overlay. | Fixed `9830054`, `70c67e7`, `16b983c` | Marketing layouts and native attachment viewers vary with message content and platform. |
| Contacts and autocomplete | 12 §§3.2–3.5, 3.9–3.12 | Mail and compose now share the kit's Avatar, including initial and image fallbacks. Contact rows and names inherit the theme's typeface. The inline reply capture includes the contact sidebar. Moved the silhouette fill into the kit with valid color-mix syntax. | Fixed `9830054`, `16b983c`, `7d77b8f` | Live profile photos, enrichment and CRM states require provider data. |
| Compose chrome, sender and editor | 05 §§3.1–3.9, 3.15 | Replaced copied glyphs, sender selector, shortcut hints and Undo presentation. Both same-origin mail frames now share the actual registered font faces. Chromium loaded Superhuman Adelle Email in Snow/Carbon and SuperMailSans Email in Light/Dark. | Fixed `9830054`, `70c67e7`, `16b983c` | The browser smoke test covers inline, popped-out and reply flows. Native detached-window chrome was outside this audit. |
| Command, shortcuts and teaching hints | 06 §§3.1–3.5, 4.9 · 16 §3.6 | The command panel already measured the specified 680 px at both widths. Its seeded default height was 376 px. Key chips, platform labels, glyphs and teaching hints now use shared presentation. Help measured 352 px wide at 1440 and 324 px at 1280. | Width verified and primitives adopted in `9830054`, `0a40c5d`, `f52ed17` | Shortcut labels in the sheets use the browser's Linux platform. |
| Search and empty results | 07 §§3.1–3.6, 3.9 | Removed local tokens, fonts and search artwork. The 24 px input, history, token editing and empty results use the same global theme as the underlying list. | Fixed `3d1086b`, `9830054`, `70c67e7` | Remote semantic results and provider-specific suggestions are outside the seeded fixture. |
| Snooze, labels and move | 09 §§3.2–3.4 · 17 §§2.4, 3.6, 3.8 | All three palettes reuse the 680 px command sheet. The fixture produced a 356 px snooze sheet and a 200 px labels sheet. Label creation now opens the spec’s Alert. Escape restores the picker with its query. | Fixed and verified `9830054`, `70c67e7`, `7d77b8f` | The sheets cover the initial pickers and the detail images cover label confirmation. Delayed delivery itself requires a provider. |
| Dialogs, errors and Undo | 01 §§3.12–3.16 · 16 §§3.1–3.6, 3.8, 3.13–3.16 | Shared dialogs handle focus return, primary actions and dismissal. Classic Carbon mail sheets use the light dialog surface. The active account owns one toast queue. A queued Undo disappears at the mailbox deadline even while waiting behind a different notification. | Fixed `9830054`, `70c67e7`, `7bd5de2`, `30b9bdf` | The sheet shows archived mail with Undo and the thread action dialog. Queue deadlines are covered by a timed test. |
| Settings and onboarding | 13 §§3.1–3.5, 3.12–3.13 · 02 §§2.1–2.2 | Removed the preview font and token copies and local icon drawings. Settings uses kit dialogs, toggles and theme application. The picker, login and account setup were captured in every profile. | Fixed `70c67e7` | The mail shell still exposes its existing settings route placeholder. Provider login and native account switching were outside the preview audit. |
| Calendar week, event colors and popup | 11 §§3.1–3.5, 3.11 · 02 §3.8 | Calendar now resolves the shared light/dark event token buckets in all four themes. The week sidebar measured 288 px. The event popup and action menus share the calendar layer and focus handling. Event and editor attendees use 20 px kit avatars. | Fixed `70c67e7`, `a25ec02`, `fee9199` | The mail shell still exposes its existing calendar route placeholder. The screenshots use the calendar preview and fake provider. |

## Reproducing the comparison

1. Run `npm install` at the worktree root. Start `VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web`.
2. Open `/0/inbox` in Chromium at one of the table's viewport sizes and DPR 1. Set the shell's persisted `ultrahuman.ui.appearance` field to `snow`, `carbon`, `light` or `dark` in the JSON object under the `ultrahuman.ui` storage key. Reload and allow the bundled fonts to load.
3. From a fresh inbox use X for selection, E to archive, Enter to read, R to reply, C to compose, Ctrl+K for Command, H for snooze, L for labels, V for move, / for search and Shift+? for shortcuts. For the empty result, submit `nonexistent-qzx928`. Open Thread actions from the reader.
4. Open `/calendar-preview.html?view=week` and `/settings-preview.html?section=theme`, `?section=login` and `?section=account-setup` for the remaining states. The settings fixture stores the demo account's theme separately. The pre-adoption calendar toggled only Origin themes, so the Classic baseline used the host theme with that preview override removed.
5. Run `npm run smoke:web -w @ultrahuman/web` for the integrated keyboard flows and `npm run smoke:compose -w @ultrahuman/web` for the editor, attachment and scheduling flows.

Before images use the implementation at `eedabe2` for mail, `46d4289` for settings/onboarding and `9c4289c` for calendar. The source comparison uses the specifications and extracted style declarations. An original-client screenshot baseline was unavailable. Motion values were checked in CSS and the reader's end states were checked in Chromium. The sheets do not measure frame-by-frame animation or glyph rasterization across operating systems.
