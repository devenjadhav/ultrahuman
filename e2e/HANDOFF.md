# Ultrahuman regression suite

## Run from the repository root

Use Node 22. The suite installs Playwright Test 1.56.1, whose Chromium revision matches the Linux browser cache on this machine.

```sh
npm ci
npx playwright install --with-deps chromium
npm run test:e2e -- --grep @smoke
npm run test:e2e
xvfb-run -a npm run test:e2e
npm run test:e2e:ui
```

The ordinary command runs Chromium headless. The Xvfb command also exercises Electron. A missing display or Electron launch failure skips the desktop test with a reason. Build and post-launch assertion failures fail that test. The reference GitHub Actions workflow runs the Xvfb command and uploads diagnostics from `e2e/results/`. Repository branch protection can select the workflow's `chromium` job as a required check.

The full Xvfb run finished in 1.7 minutes with 33 passes, five documented fixmes and zero failures. All ten committed visual baselines matched. The four smoke tests took 20.7 seconds including stack setup on this machine. They cover navigation, archive and undo through Gmail, help, split tabs, and responsive sizing. To inspect a failure, open its `trace.zip` with `npx playwright show-trace <path>`. Unexpected browser-test failures include a screenshot, trace, and the current test's combined sync-service and mock log. Each accessibility scan writes its findings to its test output directory.

## Fixture and isolation

- Global setup starts a loopback Gmail emulator with seed 42, 40 threads and a fixed mailbox clock of 2026-01-15 12:00 UTC. It starts the real sync service's mock profile with a temporary data directory, completes the normal state-bearing OAuth callback with `demo-code`, and polls the sync checkpoint and inbox. No manual account setup is needed.
- Vite builds the production renderer twice into the run's temporary directory. The service-backed preview sets `VITE_ULTRAHUMAN_SERVER_URL` to the page origin. Its preview proxy forwards REST and WebSocket traffic to the service with the service's allowed loopback origin. The second build sets `VITE_ULTRAHUMAN_FAKE=1` for visual and boot comparisons.
- One Playwright worker owns the stack. Each service-backed test stops the previous service, POSTs to authenticated `/admin/reset`, starts a fresh profile copied from the clean, stopped, post-OAuth service, and POSTs to `/api/:account/sync`. The existing sync endpoint advances the provider cursor. Restoring both sides also removes local drafts, pending modifiers, scheduler jobs and cached reads. Preview servers and the mock process stay up. Separate Playwright invocations can run concurrently with their default ephemeral ports.
- `E2E_SERVER_PORT`, `E2E_MOCK_PORT`, `E2E_WEB_PORT` and `E2E_SEED` override defaults. The checked-in axe target list was recorded with seed 42. Other seeds are useful for exploratory mailbox runs. A random token protects the fixture's loopback reset and fault controls. Global teardown closes owned children and preview servers and removes temporary SQLite, OAuth, attachment and build files.
- Boot gets one retry after cleanup. Test retries are zero. Async assertions wait for concrete route, DOM, mock API, sync or download conditions. The scroll sampler advances on animation frames. For an intermittent failure, tag the test `@quarantine` and record the repro here. The gate excludes that tag. Run it separately with `E2E_INCLUDE_QUARANTINE=1 npm run test:e2e -- --grep @quarantine`. No tests currently have that tag.

## Journey status

| Area | Verified behavior |
| --- | --- |
| Inbox and reader | Seeded row IDs in descending service timestamp order, j/k cursor, Enter, expected message text in the sandboxed iframe, Escape restoring the selected row, direct thread URLs |
| Mailbox edits | Archive advances then Undo restores UI and Gmail INBOX. Two selected threads archive together. Star and read toggles round-trip. Snooze, label and trash reach their destination or Gmail label. The shifted read shortcuts have a documented binding conflict below. |
| Commands and search | Palette Mark Done, help open/close, Tab to Important, theme persistence. Gmail-filtered search results are checked before the sender-highlight fixme. Text search highlighting also appears in the visual suite. |
| Compose | Recipient autocomplete, subject and iframe editor, Control+Enter, Gmail SENT and From/To/Subject. Reply preserves provider thread ID and In-Reply-To. Send Later uses the tomorrow-morning preset and verifies future scheduledSendAt and the Scheduled list. |
| Delivery and connectivity | Inject one real history.list 429, verify it in the provider log, and check the cached list. Insert unread mail via Gmail HTTP and assert arrival in the first row, updated tab title and incremented setBadge argument without reloading. Only the browser's native bridge is a recording stub for this test. A separate browser-offline test covers cached cursor movement and reader access after reconnection. |
| Reader resources | Seeded newsletter image is blocked and becomes loadable after Show images. The test intercepts the external image URL. The receipt download exercises the real service cache and verifies filename and PDF signature. |
| Desktop | Playwright launches the built Electron app with its own profile and the real preview as its loopback service gateway. Verify the native tab strip's unread title and dispatch a second-instance mailto link to populated compose. |
| Performance | Navigation start through first successful j cursor movement has a 4.5 s budget for each production build. The scroll benchmark supplies 5,000 seeded-shaped records at the list HTTP boundary, traverses the full virtualized list over 120 frames, verifies the last row and fails on tasks longer than 100 ms. It measures the renderer with loaded rows. |
| Accessibility | axe-core scans the real inbox, thread and compose. New serious/critical rule and element combinations fail immediately. Known combinations are listed in axe-known.json and reported as fixmes while present. Moderate and minor findings stay in the JSON report. |

## Bugs found

Use `E2E_RECHECK=1 npm run test:e2e -- --grep 'Shift\+U|from operator|axe '` to exercise the underlying assertions for the known entries.

- **Shift+U / Shift+I binding conflict.** Focus an unread thread, press Shift+I, then inspect the mock thread. UNREAD remains. Spec 06 assigns these keys to Unread and Important filters and assigns U to toggling read state. The suite tests U normally and preserves the requested shifted behavior as a fixme pending a product decision.
- **Sender highlighting.** Press /, submit `from:letters@fieldnotes.example`. The results include the correct Field Notes threads, but the sender has no highlight. The row receives the complete operator expression for its substring matcher.
- **Inbox accessibility.** Open Inbox and run the axe test. The resizable separator lacks a required ARIA value. Axe also reports insufficient contrast and nested interactive controls in options.
- **Reader accessibility.** Open the first seeded conversation. Axe reports the separator's required ARIA value and a contrast violation.
- **Compose accessibility.** Press C. Axe reports the separator, contrast on schedule/reminder controls, and positive tabindex values on recipient/editor/action controls. The rule names and affected targets for all three surfaces are checked in. Remove resolved targets when fixing the implementation.
- **Additional observations.** Pressing Enter while the Important tab button has focus opened the highlighted conversation during exploration. Tab from the list switches splits successfully. In the integrated Send Later dialog, the custom-date input received focus but Playwright could not fill it because it had no visible area. Preset selection worked.

## Baseline policy

The ten PNGs in `__screenshots__/` are ordinary reviewable repository files. Both themes use Chromium headless at 1440×900, UTC, en-US, the same frozen date and the in-process demo mailbox. The search baseline includes results for Coffee. Playwright waits for stable screenshots with animations disabled. The allowed differing-pixel fraction is 0.002. The separate responsive check expects 13.5, 15 and 17 CSS pixels per rem at widths 1280, 1440 and 1680.

After an intentional visual change, run `npm run test:e2e:update`, inspect the affected PNGs and diffs, then run `npm run test:e2e -- --grep @visual` without updating. Keep font, browser and OS changes separate from product changes when reviewing differences.

## Requested app hooks

The existing incremental sync endpoint and a fresh profile suffice. An explicit test-only full-backfill/reset entry point that also clears local jobs could eliminate service restarts. Accessible names and stable row IDs cover most interactions. Stable attributes for the active row, reader iframe, editor iframe and command input would reduce dependence on styling classes. No shared types or application files were changed.
