# Thread reading pane

Branch `codex/thread-pane`. The public entry point is `apps/web/src/components/thread-pane/index.ts`. The branch includes the reviewed mail renderer from main through merge `491cced`.

## Run and verify

From the repository root with Node 22, run `npm install`, then `VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web`. Open `http://localhost:5173/thread-pane-preview.html`. The preview has a private fixture transport behind the real Client, Runtime, mailbox hooks and modifier journal. It needs no mailbox credentials. The conversation selector includes a six-message exchange with image, text and PDF proofs, a wide newsletter with blocked images, a plain-text letter, a calendar invitation and a snoozed conversation. The appearance control uses the shared theme preference. Preview replies are disposable text areas.

Verification completed after merging the mail-render review:

- `npm run typecheck -w @ultrahuman/web`
- `npm test -w @ultrahuman/web` — 22 passing tests, including 12 reader tests
- `npm test -w @ultrahuman/mail-render` — 122 passing tests
- Vite production bundle using the preview HTML as the entry. Vite reports a bundle-size advisory for the standalone entry.
- Chromium exercised measured srcdoc bodies, image/text/PDF previews, viewer arrow keys and Escape, reply focus, archive and advance, unsubscribe confirmation, blocked images, calendar RSVP, snooze, both themes, and the 390 px layout. The 900 px newsletter entered wide mode. The downloaded ZIP passed its integrity check and contained all three fixtures.

The single additional dependency is `fflate`, loaded on demand for Download all. Refresh the repository lockfile at integration. The root lockfile belongs to the integration branch.

## Shell, list and keyboard integration

Mount inside the shell's `DataContext.Provider`, in a parent with a definite height. The reader establishes `AccountContext` for its descendants, including the compose slot. Supply provider account and thread IDs. Changing either ID resets reader-local state. Set `isVisible={false}` when the list owns the viewport. Pass `sourceList` for move-from-label and trash/search visibility. Opening the pane uses `useThread` with the default mark-read behavior. Pass `markRead={false}` for passive previews.

```tsx
const reader = useThreadPaneController()

<ThreadPane
  ref={reader}
  accountId={account.id}
  threadId={selectedId}
  sourceList={listId}
  onNavigateThread={openAdjacent}
  onThreadActionCompleted={(action, ticket) => {
    if (ticket.canUndo) displayUndo(ticket.undo, ticket.expires)
    if (shouldAdvance(action)) openAdjacent(1)
  }}
  renderInlineCompose={intent => (
    <InlineEditor {...intent} onClose={() => reader.current?.dismissCompose()} />
  )}
/>
```

The example uses shell-owned list, editor and undo functions. A navigation direction of `1` means next and `-1` means previous. Back defaults to the data router's `closeThread()`. Label chips navigate to the appropriate account's label list. Override those behaviors with `onBack` or `onOpenLabel`.

`useThreadPaneController()` returns the ref passed to the pane. Read `reader.current` **at command execution time**. It is null while hidden, loading or missing. `messageId` is the focused message. The typed API lives in `contracts.ts`.

| Intent | Controller methods |
| --- | --- |
| Focus and scrolling | nextMessage, prevMessage, firstMessage, lastMessage, scrollStep, scrollPage, scrollAcross |
| Reading states | expand, collapse, toggleExpansion, toggleAll, toggleDetails, toggleQuoted, enter, back |
| Compose | reply, replyAll, forward, dismissCompose |
| Attachments and links | openAttachment(index = 0), openLinksAndAttachments |
| Thread actions | archive, unarchive, trash, star, read, snooze, remind, labels, move, spam, mute, unsubscribe, print, summarize |

The command palette can invoke these methods directly. The preview sets `standaloneKeys` to register core thread-scope shortcuts. Integrated shells should use the shared registry. `O` cycles through expansion and quotes. `Enter` expands a collapsed message or starts Reply All. Escape collapses an open summary or a collapsible message before returning to the list. The last message and active drafts stay expanded. `Shift+O` toggles the stack. `Shift+H` shows address details inline. Local shortcut handling yields to dialog controls, text inputs and the editor.

Each modifier-backed action posts through `useDispatchModifier`. On successful local queue submission, the pane calls `onThreadActionCompleted(action, ticket)` while the initiating reader is still mounted. The ticket contains `submitted`, `expires`, `canUndo` and `undo()`. The shell decides which actions advance and can retain the ticket after navigation. Provider replay happens asynchronously. Native print uses the desktop preload's `print()` with compatibility for `onPrint()`, then browser print as fallback.

## Compose and enrichment slots

- `reply(messageId?)`, `replyAll(messageId?)` and `forward(messageId?)` default to the focused message. They expand and focus the target, call `onComposeIntent({kind, messageId, threadId})`, and mount `renderInlineCompose` with the same object beneath the body and attachments of that specific card. The separator and `.hasComposeForm` style belong to the reader. The editor owns recipients, persistence, focus and send/discard. Call `dismissCompose()` on completion. The standalone shifted reply keys call `onPopOutCompose` when supplied.
- `summary` accepts `headline`, React `detail`, `copyText`, `loading`, optional `feedback` content and `lastMessageId`. A stale message ID hides an outdated summary. `onSummarize` requests content. The reader manages expansion, scrolling and copy. Supply text or trusted React nodes.
- `invites[messageId]` accepts event display data. The reader also recognizes downloaded ICS attachments and extracts the first VEVENT, wall-clock times, location, description, conference URL, attendee names and the active account's response. Original invitation photos are bundled locally. `onRsvp(messageId, 'Yes' | 'Maybe' | 'No')` emits an intent. The calendar owner supplies the updated response.
- `messageStatus(message)` supplies optional read-status tooltip, opened state, opener names, timestamp and sending service. `renderNudge` accepts a trusted React node. The exported `Nudge` can also be mounted in the right sidebar. `EmailPreviewWindow` is a separate compact mock inbox for onboarding. `AttachmentCard small` supplies the compact attachment variant.

## Spec mapping and decisions

| Reference | Implementation |
| --- | --- |
| 01 §3.7–3.8, 03, 04 §2 and §3.1–3.3 | Visible pane, floating Back gutter, fixed header, message scroller, subject and label chips, header actions, keyboard focus, shadow and wide-mode layout |
| 04 §3.5–3.7, §4.1–4.9, 06 §4.2.3 | Expansion snapshot before optimistic mark-read, participant summaries, inline From/To/Cc/Bcc details, shortcuts, quote cycle, image controls, link interception and native URL preview |
| 04 §3.8–3.10, §4.10 and §4.15, 11 | Four-up attachment cards, compact cards, drag-out, separate downloads, ZIP download, modal viewer, ICS and RSVP |
| 04 §3.4, §4.11–4.20, 09, 15 §2.3 | Summary slots, read-status presentation, reminder/scheduled markers, unsubscribe confirmation, new arrivals, trash markers, print and nudges |
| 05 §2.1, §4.1 | Inline compose slot beneath the selected message |
| 02, 12, 16, 17 | Origin tokens, local avatar/icon/tooltip/key/dialog implementations, label navigation and provider-label move deltas |

The assignment calls for on-screen iframes, a collapsed-row avatar, sender image approvals and an ellipsis with accessible “Show trimmed content” text. Email bodies go through `buildEmailDocument` and `observeEmailFrame` with exactly `sandbox="allow-same-origin"`. Raw quote fragments re-enter the same renderer. The browser supplies the native PDF viewer with a typed blob after checking the file signature. Text previews render as text. The download service's attachment disposition is preserved.

## Integration requests and fidelity limits

- Replace preview-only `_tokens.dev.css` and the two preview font files with the shared UI theme/font entry when integrating ui-kit. Swap the local avatar, extracted GDS paths in `icons.tsx`, Key/Tooltip, native dialog wrapper and MessageBar for their shared counterparts. Preview assets are sourced from the documented build 38dcdc18. Calendar JPG filenames retain their source hashes.
- Add typed `threadImageSenders: Record<AccountId, string[]>` to shared preferences. The reader currently adds this JSON-compatible field through the existing preferences store. Approvals are account-scoped, normalized by sender address, survive reload and apply to every matching message. “Show images” lasts for one message during the reader session.
- Expose per-thread loading and HTTP-error status from `useThread`. The reader currently coalesces an additional error observer onto the same detail GET so another request's failure cannot mark the active thread missing.
- Publish mail-render declarations or enable `allowImportingTsExtensions` in the web project. Direct typechecking through the current raw workspace exports produces TS5097. The local `mail-render.js` re-export and its narrow declaration file let Vite run the reviewed package while keeping the web compiler configuration intact.
- The server's current unsubscribe replay handles a List-Unsubscribe mailto address. Body links and HTTPS headers can be detected and confirmed in the reader, but full HTTPS/one-click replay, block-sender fallback and retry deduplication belong to the service. Mute uses the provider's `[Superhuman]/Muted` label with archive. Ongoing mute enforcement on new arrivals needs sync-service support.
- Calendar writes, summary generation, sender-service metadata, tracked opens, shared-message markers, persisted draft hydration and provider delivery require their owning integrations. The ICS fallback handles the first event and common invitation fields. Rich attached-message MIME rendering uses a text fallback in this viewer.
- The browser smoke test covered the fixture mailbox. Live Gmail, Electron print/Finder, screenshot diffs against a running Superhuman client, full screen-reader traversal and the long-tail newsletter layouts remain unverified. The native Finder action depends on a completed download event with a filesystem path. The reader uses native scrolling and system font fallbacks inside message documents. First-use coaching, the animated star sprite, team/comment workflows and every pixel of the source transitions remain fidelity gaps.
