# Ultrahuman UX standard

Ultrahuman is a 1:1 replica of the Superhuman web client (build `38dcdc18d91b0a52a609`). "Polished" means indistinguishable from Superhuman in look, motion, timing and behaviour. This document is the bar every UI change is measured against. The reverse-engineered specs in `docs/spec/00–18` and the extracted sources in `_extracted/` (CSS values, strings, timings, class names) are the law; when this document and the spec disagree, the spec wins and this document gets fixed.

## 0. Non-negotiables

1. **Do what Superhuman does.** No invented affordances, copy, icons, colours, spacings or animations. Every visual or behavioural decision cites a spec section or an extracted CSS/JS location.
2. **Nothing the user does ever feels slow.** Every keypress and click produces a visible response in the next frame. Network latency is hidden behind optimistic state, prefetching and skeletons that match the spec.
3. **Nothing fails silently and nothing fails loudly with internals.** Every error reaches the user as Superhuman copy with an action (Retry, Undo, Settings) and never as a stack trace, `TypeError`, JSON or HTTP status.
4. **Keyboard first.** Every spec 06 shortcut works in its scope; focus is never lost; Escape always goes back; the mouse is optional everywhere.
5. **Both themes, always.** Snow and Carbon (and Light/Dark Origin) are verified for every change, at 1440×900 and 1280×800.

## 1. Fidelity

- Geometry, typography, colour and iconography come from the design tokens (`docs/spec/02`, `@ultrahuman/ui`) and the per-surface CSS tables in the specs. Hard-coded values are allowed only when the extracted CSS hard-codes them, and the comment cites the CSS line.
- Strings are Superhuman's strings, character for character (notifications, dialogs, tooltips, empty states, menu labels, shortcut help). The specs list them; `_extracted/index/` is the grep index.
- Hover, focus, active, selected, disabled and highlighted states exist exactly where the spec has them and nowhere else. Example: the thread row action bar (`.ThreadActions`) appears only on the highlighted, unselected, non-draft row (spec 03 §row anatomy), with the spec's icons, order, size (24×24, radius 11), tooltips and 150 ms transitions.
- Motion matches spec durations and easings (row arrival/departure, pane transitions, dialog enter/exit, notification slide, Inbox Zero). `prefers-reduced-motion` is honoured as Superhuman honours it.
- Layout never shifts after first paint except for user-initiated changes. Fonts are preloaded; there is no flash of unstyled or fallback text; theme classes are on `<body>` before React mounts (spec 01 §2.4 skeleton).
- Density and alignment are pixel-checked against the spec at the two reference viewports. A ruler screenshot (before/after with the spec value annotated) is the evidence.

## 2. Feedback and errors

- Every mutating action is optimistic: the UI changes in the same frame, the notification appears per spec 16 (type, accent colour, copy, duration, Undo key `z`), and the server result reconciles silently. A failed action rolls back visibly and tells the user why in Superhuman copy with Retry.
- Transport errors, timeouts, 4xx/5xx, offline and auth expiry each map to the spec's surface: `Notification` type `error`, the `MessageBar` offline banner, the `Dialog-offline` confirm, the reconnect prompt in settings. Raw error text is a P0 bug.
- Loading states use the spec's skeletons and spinners (`isLoadingSkeleton`, list status rows, reader placeholder) and appear within 50 ms when data is not local; they never flash for data that is local.
- Empty states (Inbox Zero, empty split, no results, no drafts, no attachments) are the spec's, with copy, art and animation.
- Confirmation dialogs, destructive-action guards and undo windows follow spec 16 and the per-feature specs (send undo window, bulk archive undo, label create confirm).

## 3. Performance budgets (measured on the production build, locally, warm cache)

| Interaction | Budget |
|---|---|
| First paint of the shell skeleton | < 300 ms |
| Interactive inbox (rows rendered, j/k works) | < 1000 ms |
| Keypress to visible response (j/k, x, s, e, #, Escape) | < 16 ms (next frame) |
| Open a thread whose body is local | < 100 ms to rendered message |
| Open a thread whose body is not local | skeleton < 50 ms, body as soon as fetched; bodies of the highlighted row and its neighbours are prefetched |
| Search as you type | suggestions < 100 ms, local results < 150 ms, remote results streamed with the spec's pending state |
| Compose open, reply open | < 100 ms to focused editor |
| Scroll 5 000-row list | no frame > 16 ms, no long task > 50 ms |
| New mail visible after it lands in Gmail | < 15 s while the window is focused |
| Memory after 30 min of use | flat (no unbounded growth) |

Measure with the Playwright perf and boot specs in `e2e/` plus a trace for anything new. Record numbers before and after in the backlog item. A change that worsens any budget is rejected even if it fixes something else.

## 4. Interaction and keyboard

- Spec 06 is the map: every command in its scope (list, thread, compose, search, calendar, dialog, action pane, label switcher), with the spec's sequences and modifiers, and the palette (`⌘K`) and shortcut help (`?`) listing exactly what the spec lists.
- After any action focus lands where Superhuman puts it (next row after archive, list after Escape, editor after reply, search input after `/`). No action leaves focus on `<body>`.
- Selection, ranges, bulk actions, split tabs, folders and the label switcher behave per spec 03/10/17, including Enter/Space on focused controls.
- Mouse behaviour mirrors keyboard behaviour; hover never changes layout; cursors match the spec.

## 5. Accessibility baseline

- axe: zero serious or critical findings on inbox, thread, compose, search, settings and calendar in both themes (`e2e/axe-known.json` must shrink, never grow).
- Visible focus per spec; AA contrast everywhere; semantic roles that Superhuman uses or better.

## 6. Scope and safety for agents

- Work only against the Gmail emulator / fake data layer / the Playwright stack. **Never** connect to, read from or act on the live service on `127.0.0.1:7777` or the profile in `~/.ultrahuman/`; it is the owner's real mailbox. Never bind ports 5173 or 7777.
- Stay in `apps/web/**` and `packages/ui/**` for product code. `e2e/**` may be edited to add coverage or to correct a wrong or time-dependent test, never to weaken or remove an assertion; say why in the commit. If a UX item cannot be met without a service change, describe the exact change in the backlog item and stop.
- Never push. Never commit to `main`. Never edit visual baselines without recording the before/after PNGs and the reason in the item.

## 7. Definition of done for a UX item

1. Reproduced, with a screenshot or trace in `evidence/<item>/before-*.png`.
2. Spec or extracted-CSS citation for the intended behaviour, quoted in the item.
3. Fixed with the kit's tokens and primitives; unit test for any logic; Playwright journey or visual check for any behaviour.
4. `npm run typecheck -w @ultrahuman/web`, `npm test -w @ultrahuman/web`, the relevant `npm run test:e2e -- --grep …`, and the full `npm run test:e2e` once per iteration, all green.
5. After screenshots in Snow and Carbon at 1440×900 in `evidence/<item>/after-*.png`, plus numbers for anything performance-related.
6. One commit per item: `ux(<surface>): <what changed> [UX-nnn]`, and the backlog item moved to `ready` with the commit SHA and evidence paths.

## 8. Verification rubric (what the verifier checks before merging)

- Gates: typecheck, unit tests, full E2E under Xvfb, production build, all green on the candidate commit.
- Each `ready` item: evidence exists, the citation is real and the implementation matches it (values checked), both themes reviewed, no adjacent regression in the screenshots, perf numbers not worse.
- The batch merges only if every `ready` item passes. Otherwise nothing merges and each failing item gets a precise rejection note (what, where, expected vs observed, how to verify).
