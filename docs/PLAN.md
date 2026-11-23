# Plan

## Phase 0 — Reverse engineering (running)
Claude workflow `superhuman-reverse-engineer` writes `docs/spec/00..18-*.md`, `tokens.json/css`, `shortcuts.json`, then verifies and sweeps coverage.

## Phase 1 — Foundations (parallel handoffs, isolated worktrees)
| # | Task | Owner | Branch |
|---|------|-------|--------|
| F1 | Sync service: Google OAuth, Gmail sync (backfill + history delta), SQLite+FTS5 store, modifiers queue, scheduler, REST+WS API | Codex | codex/sync-engine |
| F2 | Electron shell: windows, native account tab bar, menus, notifications/badge, mailto:/deep links, OAuth loopback, server spawn | Codex | codex/electron-shell |
| F3 | mail-render: sanitizer, quote/signature detection, cid images, remote image blocking, dark-mode transform | Codex | codex/mail-render |
| F4 | core libs: natural-language date parser (snooze/send later) + keyboard shortcut engine (sequences, scopes) + command registry + search query parser | Codex | codex/core-libs |
| F5 | ui: tokens/themes/fonts from spec 02 + primitives from spec 16 | Claude | claude/ui-kit |

## Phase 2 — The UI (after specs land)
Thread list + splits (03,10,17) · Thread pane + messages (04) · Compose (05) · Command palette + shortcuts wiring (06) · Search (07) · Snooze/reminders/send-later UI (09) · Settings/onboarding/login (13) · Contacts sidebar (12) · Calendar (11) · AI surfaces (15, later)

## Phase 3 — Integration & polish
Merge branches, end-to-end against a real Gmail account, screenshot-diff against Superhuman, perf (virtualized lists, instant actions), packaging (electron-builder).

## Phase 4 — Personal extensions
Local API hooks for custom tooling, custom data panes, Claude-backed AI features.
