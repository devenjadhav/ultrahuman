# Ultrahuman

A from-scratch, 1:1 clone of the Superhuman email client for personal daily use, built so custom features and data sources can be layered on top.

```
apps/
  server/     local sync service: OAuth, Gmail sync, SQLite+FTS5, HTTP/WS API (also the integration point for personal tooling)
  web/        React renderer — the Superhuman UI
  desktop/    Electron shell — windows, account tabs, menus, notifications, badge, mailto:, deep links
packages/
  core/       shared domain types + pure libs (date parsing, shortcut engine, query parsing)
  mail-render/ HTML email sanitization, quote detection, inline images
  ui/         design tokens, themes, fonts, primitives
docs/
  ARCHITECTURE.md  how the pieces fit
  PLAN.md          phased plan + task board
  AGENT-GUIDE.md   rules for agents working on a handoff branch
  spec/            reverse-engineered specs of Superhuman (source of truth for fidelity)
```

Dev: `npm install` at the root (npm workspaces, Node 22).
