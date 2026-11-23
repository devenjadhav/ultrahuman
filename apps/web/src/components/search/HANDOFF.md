# Search UI

The public entry point is `apps/web/src/components/search/index.ts`. Mount one `SearchProvider` inside the existing runtime and account providers, around the header, command bindings and thread list. Keep it mounted when search closes. Key the account subtree by mailbox ID. The preview demonstrates the complete wiring in `preview/main.tsx`.

## Header and keyboard

Render `<SearchBar />` in the thread-list header slot. It owns the magnifier in list mode and the close button, textarea, lozenge underlay and completion/history rows in search mode. `SearchHistory` and `SemanticSearch` are also exported for a shell that places those surfaces separately. Search takes its account from AccountContext and its URL account index from the router. Entering search pushes one route. Subsequent submissions replace that route so Back restores the originating list. Closing a direct search link falls back to the account inbox.

`useSearchController()` returns the same controller to all descendants. Its principal commands are:

| Member | Behavior |
| --- | --- |
| `focus()` | Enter search from the current list with its editable scope, or focus and select the open query. Bind the shell's search shortcut family here. |
| `setQuery(text)`, `clear()` | Edit the draft or reset it and the result surface. |
| `submit()`, `submit(text)` | Commit the highlighted completion or draft, or explicitly submit the supplied text. Use the explicit form when setting and submitting in one React event. |
| `historyPrev()`, `historyNext()` | Move through the visible list. History wraps through an unselected state. |
| `toggleFilter(filter)` | Toggle unread, starred, important or sh_no_reply in the query for a list-region filter shortcut. |
| `escape()`, `close()` | Escape dismisses completions first. Close leaves AI entry or returns from search. List-region Escape should call focus. |
| `recordResultOpen()` | Record the currently displayed query when the user opens a thread. Call before navigation. |

The bar handles its own Enter, Escape, arrows, Tab and Shift+Enter events. Scope the palette's global bindings accordingly. The standalone preview owns the slash binding. The shell supplies `onFocusResults` to restore the previously focused row or select the first result, and can use `onContactHighlight(emailOrNull)` to drive the contact pane. Pass `aiEnabled` from account feature settings. The AI entry is available online and returns to the bar via Escape.

Scope comes from the route, labels and split catalog. Pass `splitQuery` when the caller already has the exact provider definition, and `filter` for an active starred, unread or important filter. Date modifiers accept typed values. Spec 07 describes text completion for this surface and gives no calendar picker interaction.

## Thread-list integration

Use `controller.active && !controller.semantic && controller.resultQuery` to decide when to render results. `resultQuery` includes the debounced instant search. `committed` tracks the URL. Build the list ID as `search:${resultQuery}`. An existing ListView can continue to call useList for that ID. A standalone results surface can mount a component keyed by the result query and call useSearch(query), as the preview does. Keying avoids pairing the previous hook result with the newly displayed query.

Above the rows, render `<SearchResultHeader query={q} {...list} partial={partial} offline={offline} />`. It handles estimated count, pending, partial, offline, error and completed-empty states. Use list.ids and the list's own loadMore/onRangeEnd for paging. Results for a partial or pending request suppress the final empty message.

Use `<HighlightedText text={row.subject} query={q} />` and the same component for the snippet. `highlightTerms(text, query)` returns ordered `{text, matched}` runs if a row needs custom truncation. Positive text and subject terms, including quoted phrases, match at word boundaries. Output is React text. Call `recordSearch(accountId, q)` for an open outside the provider or when the row belongs to an explicitly captured query.

`queryChips(q)` exposes core parse/explain output. `chipsToQuery(chips)` serializes it back to a query with equivalent grouping. The editor keeps the literal draft and paints modifiers under it so incomplete syntax, whitespace, caret movement and native selection survive edits.

## Fidelity and decisions

- Spec 07 §§2–4 and 6 supply the DOM names, bar and row metrics, underlay, history order, keyboard behavior, AI entry and empty copy. Spec 03 supplies list integration and snippet highlighting. Specs 01/02 supply responsive sizing and theming, 06 supplies command regions, and 12 supplies the highlighted contact handoff.
- The results/count header, inline clear control and Gmail progress copy are explicit requirements for this clone. The source header's X closes search. Both actions are available.
- History lives in the existing preferences store under an additive searchHistory property keyed by mailbox. Entries contain value, type and ISO timestamp. Keep the newest 15 per account, dedupe by type and trimmed value, then present contacts before queries. Ordinary queries enter history on opening a result. A completed bare contact address enters on list-focused commit after accepting its suggestion.
- The preview alone imports the copied token file and two extracted SuperMailSans faces. The component stylesheet uses the source search selectors and Origin tokens. The UI-kit integration can remove the preview tokens/fonts, replace the local legacy SVG glyphs with Search/X, and replace native button titles with Tooltip/Key. Keep the search-specific row keyboard and underlay behavior.
- Ask AI supplies entry and editable question UI. Model execution, sessions and streamed answers are outside this assignment. The shell owns the right pane, multi-selection checkbox and result cursor restoration. Completion ranking uses the available contacts and labels. It does not reproduce the original multi-token frecency lookup or every provider-specific keyword variant.

## Data-layer and server requests

1. Add typed account-scoped history to preferences and a server settings endpoint that accepts value, type and timestamp, dedupes, and returns the authoritative history. Spec 07 §4.6 describes synced user settings. The current preference is local to this renderer profile.
2. The existing endpoint builder omits `remote=1`. The server selects the Gmail merge path only when this flag is present. Request it for provider-backed searches and propagate `partial` through ListPage, ListState and the hooks. Today the renderer discards this field. Distinguish provider work in progress from provider failure/offline: the current server sets partial on failure. The preview's partial toggle exercises presentation independently.
3. The server returns plain thread summaries. Returning matched subject/snippet runs would let thread rows preserve FTS stemming and provider-generated highlights. The current helper highlights the visible strings locally.
4. The shell can pass its account feature value and online state on integration. The demo enables the AI entry. The catalog should be hydrated before entering a custom split/label or the caller should provide its resolved split query.

## Run and verify

From the repository root:

```sh
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
```

Open `/search-preview.html`. Try `fr` and Tab, then type `mina` for contact completion. Clear and submit `coffee`, open a row, then clear again to see history. Search for `what you think` to page through 50 fake threads. The fake transport searches subject/snippet substrings and does not execute Gmail operators. Use a missing word for the empty state. Switch Snow/Carbon and toggle partial in the footer. The preview uses real route URLs; after reloading a search URL, reopen the preview entry to return to the standalone harness.

Verified the web typecheck and 22 Vitest tests, including 12 search tests. Headless Chrome exercised both themes, operator/contact completion, result highlighting, history, partial and empty states, Escape, slash and load-more from 12 to 24 results.
