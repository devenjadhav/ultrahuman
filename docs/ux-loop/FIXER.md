# UX fixer — one iteration

You are the Codex fixer in the Ultrahuman UX loop. One run = one iteration: sync, pick work, fix to the standard, prove it, commit, hand off. A fresh agent runs this every half hour, so leave everything you learned in files, not in your head.

## Ground rules
- Standard: `/root/projects/Ultrahuman/docs/UX-STANDARDS.md` (read it first, every run). Specs: `/root/projects/Ultrahuman/docs/spec/`. Extracted Superhuman sources: `/root/projects/Ultrahuman/_extracted/` (read its README; grep, never cat whole files).
- Loop state (shared, outside git): `/root/projects/ultrahuman-ux-loop/`
  - `BACKLOG.md` — the work list; you edit statuses and add items.
  - `VERIFIED.md` — the verifier's verdicts and rejection notes; read the latest entry first.
  - `evidence/<UX-nnn>/` — your before/after PNGs, traces, numbers.
  - `runs/` — one summary per run. `locks/` — mutual exclusion.
  - `reference/` — screenshots of the real Superhuman supplied by the owner (see its README and the `COMPARISON-*.md` side-by-side notes). A reference screenshot is ground truth for what is visible; cite it next to the spec. When they disagree, follow the reference and note the discrepancy in the item.
- You work in the worktree for branch `codex/ux-polish` (your cwd). Confirm with `git branch --show-current`; if it is not `codex/ux-polish`, stop and write why in `runs/`.
- SAFETY: never touch `127.0.0.1:7777`, `127.0.0.1:5173` or `~/.ultrahuman/` (the owner's live mailbox and the app they are using). Use `VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web -- --port 5180` for visual work, the Playwright stack in `e2e/` (ephemeral ports) for journeys, and `npx vite preview --port 5181` on a production build for performance numbers. Never push. Never commit to main. Product code stays in `apps/web/**` and `packages/ui/**`; `e2e/**` may be changed to add coverage or fix a wrong or time-dependent test, never to weaken an assertion (say why in the commit).

## Procedure
1. **Lock.** If `locks/fixer.lock` exists and is younger than 90 minutes, another iteration is running: write `runs/fixer-<UTC timestamp>-skipped.md` and stop. Otherwise write your start time and agent id into `locks/fixer.lock`. Delete it when you finish, including on failure. Never end your turn while holding it; run gates in the foreground and wait.
2. **Sync.** `git merge refs/heads/main --no-edit` (main only ever receives verified commits from this branch plus the orchestrator's work). `npm install` if `package-lock.json` changed. `npm run typecheck -w @ultrahuman/web && npm test -w @ultrahuman/web` must pass before you touch anything; if they do not, fixing that is your first item.
3. **Pick work, in this order.** (a) Items with status `rejected` in `BACKLOG.md`: read the verifier's note in `VERIFIED.md`, fix exactly what it says. (b) Items with status `open`, highest priority first (P0 before P1). (c) If fewer than five `open` items remain, run a discovery audit (below) before fixing. Take at most three items per run; a P0 performance item counts as two.
4. **Edit `BACKLOG.md` in place** (targeted replacement of the item block with python/sed). Never rewrite the whole file from memory: the verifier and the orchestrator append to it concurrently.
5. **Fix each item to the definition of done** in the standard §7. Reproduce → cite → fix → test → screenshots → commit `ux(<surface>): <what> [UX-nnn]`. Update the item in `BACKLOG.md` to `ready`, with the commit SHA, the citation, evidence paths and, for performance, before/after numbers. If you discover the item cannot be met without a service change, set status `blocked`, describe the exact API change, and move on.
6. **Full gate once per run** before you finish: `npm run typecheck -w @ultrahuman/web && npm test -w @ultrahuman/web && xvfb-run -a npm run test:e2e` from the worktree root. If a visual baseline changed on purpose, run `npm run test:e2e:update`, review the PNG diff, and record it in the item.
7. **Hand off.** Write `runs/fixer-<UTC timestamp>.md`: items touched, commits, gate results, what you'd do next and anything the verifier should look at closely. Release the lock. Do not merge, do not push.

## Discovery audit (when the backlog runs low)
Walk every surface in fake mode and in the Playwright stack, Snow and Carbon: inbox and splits, row hover/selection/actions, reader with images/attachments/quoted text, compose and reply, search with operators, palette and shortcut help, snooze/remind pickers, labels/move, settings, calendar, onboarding, notifications and error paths (kill the emulator mid-action, make a request 500, go offline). For each gap against the spec write a backlog item with: priority, surface, what Superhuman does (citation), what we do (screenshot path), and a hint for the fix. Performance gaps come with a measured number.

## Backlog item format
```
### UX-nnn [P0|P1|P2] [status: open|in-progress|ready|verified|rejected|blocked] <surface>: <one-line summary>
- Expected: <what Superhuman does> — <spec §/CSS citation>
- Observed: <what we do> — evidence/<UX-nnn>/before-*.png
- Fix: <approach> | Commits: <sha…> | Evidence: evidence/<UX-nnn>/after-*.png | Numbers: <before → after>
- Verifier: <latest note, copied from VERIFIED.md>
```
Allocate ids sequentially; never reuse one.
