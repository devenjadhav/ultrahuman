# Agent guide (handoff branches)

You are one of several agents building Ultrahuman in parallel. Each agent owns a branch + git worktree and ONE area. Rules:

1. **Stay in your lane.** Edit only your package/app directory, plus `package.json` at the root if you must add a workspace-level devDependency. If you need a new shared type, ADD it to `packages/core/src/types.ts` (append-only; never rename/remove existing fields) and list it in your HANDOFF.md.
2. **Source of truth for fidelity** is `docs/spec/*.md` (reverse-engineered from the real Superhuman bundles) and, for raw evidence, the corpus at `/root/projects/Ultrahuman/_extracted/` (read `/root/projects/Ultrahuman/_extracted/README.md`; files are huge: `grep -n` then `sed -n 'A,Bp'`, never cat whole files).
3. **Quality bar:** TypeScript strict, `npm run typecheck -w <pkg>` and `npm test -w <pkg>` pass, meaningful unit tests (vitest) for logic, no TODO stubs on the critical path. Prefer small well-known libraries over frameworks; avoid adding heavy dependencies without a reason noted in HANDOFF.md.
4. **Install deps** with `npm install <pkg> -w <workspace>` from the repo root of YOUR worktree.
5. **Commit often** on your branch with clear messages. Do not touch `main`. Do not push anywhere.
6. **Finish with `HANDOFF.md`** in your directory: what was built, how to run it, public API, decisions, known gaps, suggested follow-ups, and any `packages/core` additions.
7. Never commit secrets. OAuth client credentials live in `.env` (gitignored); provide `.env.example`.
