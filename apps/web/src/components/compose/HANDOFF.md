# Compose editor

The compose editor and its standalone preview live on `codex/compose-editor`. The F8 fixes use the integrated shell and UI kit from `main` at `97ecdb4`.

## Run and verify

From the repository root, use Node 22.

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
```

Open `/compose-preview.html`. The navigation switches between new, reply, reply all, forward and popped-out drafts. Switch themes while editing to exercise the iframe as well as the form. The preview uses the real renderer hooks over the in-process fake server. Its fixtures add a From alias with a signature and a `;thanks` snippet. Reloading resets the fake mailbox.

```sh
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
npm run build -w @ultrahuman/web
npm run smoke:compose -w @ultrahuman/web
```

Set `CHROME_BIN` if Chrome or Chromium is installed outside the detected paths. The smoke test starts Vite, exercises the editor in the preview, then opens the integrated inbox to check keyboard traversal and custom scheduling.

## F8 verification

- **Send Later (spec 09).** The shared `.Command` class identifies a full-screen flex container. Applying it to the dialog panel laid out the heading, input and presets side by side, leaving the input 0 px wide. Compose now assigns that class to the kit Overlay and renders the dialog as its child. In a 1280 px Chromium viewport, the date field measured 608 × 32 px. Typing `3 days` and pressing Enter applies the core parser’s date. Presets and the modal Tab trap work in the same dialog.
- **Keyboard (spec 05 §4.16).** Native DOM traversal runs from the recipient fields through subject, Squire, footer actions and header buttons. CSS positions the header buttons in their original corner. The From selector resumes Tab from its trigger when focus is in its portaled list. Plain Tab stays local to compose controls so the shell’s list-indent shortcut cannot consume it.
- **Contrast.** Send later and Remind me use the kit’s base text and surface tokens. Axe measured 6.48:1 in Snow, 6.79:1 in Light, 5.26:1 in Carbon and 6.46:1 in Dark, against a 4.5:1 requirement.
- **Tests.** The web typecheck and all 190 web tests passed before and after the change. Chromium passed the compose smoke and the service-backed Scheduled-list test. The integrated smoke covers forward and reverse tabbing across the iframe, typing a custom date, wrapping focus in the dialog and returning focus to the editor.
- **Axe recheck.** Run `E2E_RECHECK=1 npm run test:e2e -- --grep 'axe compose'` from the root. The report at `e2e/results/presentation-axe-compose/axe.json` has zero serious or critical compose findings. The full-page assertion still fails on the shell’s critical `aria-required-attr` finding on `.shell-resize`. The report also lists a moderate `landmark-unique` finding on `.LeftPane`. The compose baseline retains only the resize handle.

## Mounting

Import `ComposeForm`, `ComposeFormProps` and `ComposeCommands` from `src/components/compose`. The renderer must start its runtime, load accounts and provide both `DataContext` and `AccountContext`. Mount a new form in the draft pane. Mount an inline reply immediately below the source message in the conversation. Pass the hydrated message when creating a reply or forward.

```tsx
<ComposeForm
  draftId={draftId}
  kind="replyAll"
  message={message}
  poppedOut={popped}
  onPopChange={setPopped}
  popoutMount={composePaneElement}
  onDraftIdChange={setDraftId}
  onRequestSearch={openSearch}
  onFocusMain={focusThread}
  onClose={handleComposeClose}
  commands={composeCommands}
/>
```

- Supply a stable draft ID. The controller joins the draft fetch before enabling edits. Stored drafts take precedence over generated defaults.
- Omit `poppedOut` for locally managed presentation. `initiallyPoppedOut` seeds a new pop-out. The optional `popoutMount` places its surface in a shell-owned DOM element. Keep the controller mounted through a send so its pending notification stays visible. The form manages the root `hasPoppedOutDraft` class and preserves caret and header state across presentation changes.
- `onClose` receives `saved`, `discarded` or `sent`. The host owns navigation and restoration of the message or action-pane focus. Editing a reply subject creates a detached draft with a new ID and opens it popped out. Use `onDraftIdChange` to update routing.
- The command ref exposes `focusBody`, `attach`, `insertImage`, `includeOriginalAttachments`, `insertSnippet`, `insertEmoji`, `send`, `undoSend`, `sendLater`, `remindMe`, `pop` and `discard`. Compose shortcuts work directly in the form and the iframe. Global C/R/A/F entry points, search and returning focus to the shell belong to the host.
- Pass `signatures` as an email-to-HTML map for per-alias signatures. The default is `Account.signatureHtml`. `includeSignatureOnReplies` controls initial insertion in replies and forwards. `snippets` optionally overrides the account catalog. `autoFocus={false}` is available for background mounts.

## Implementation map

| Spec | Implementation |
|---|---|
| 05 §§2.1–2.4, 3.1–3.7, 4.1–4.3, 4.13–4.16 | ComposeForm, RecipientList, From and model implement placement, header visibility, chips, ranked suggestions, alias selection, reply recipients, subject prefixes and the recovered typographic replacement table. ContactAvatar follows the small initial/photo layout from spec 12. |
| 05 §§3.8, 4.4, 4.18 | BodyEditor runs Squire inside its own same-origin sandboxed document with a nonce-restricted script policy. editorHtml keeps sanitized outgoing image URLs separate from display placeholders. The draft retains the original collapsed quote for sending. Inline attachments round-trip as CID references. |
| 05 §§2.5, 3.10, 4.5 | Selection toolbar, link editing, color palette, quote/list toggles and Squire undo/redo. Alt+F10 focuses the formatting controls. The requested size, code, indent, outdent and clear actions live under the overflow button to preserve the reference toolbar row. |
| 05 §§2.6–2.8, 3.9–3.13, 4.6–4.8, 4.19 | Binary attachment uploads with progress, drop/paste handling, inline snippets with variables, emoji keyword search, footer actions and the UI-only AI prompt. The fake transport uses FileReader and keeps attachment bytes in memory. |
| 05 §§3.15, 4.9–4.12, 5–6 and specs 06, 09, 16 | DatePalette, validation, send, Overlay and HintButton implement date entry, send preflight, ordered saves and sends, notifications, alerts, focus handling and shortcut hints. |
| 01, 02 and 05 §3 | reference.css contains applicable selectors extracted from build 38dcdc18d91b0a52a609. compose.css adapts them to the form, iframe, overlays and native controls. |

## Integration decisions and limits

- Autosave uses the data layer's 400 ms debounce. Sending flushes the latest edit first. A failed save leaves the editor available. The renderer currently postpones dispatch for ten seconds to support Undo and Instant Send.
- Scheduled sends persist `scheduledSendAt`. The renderer shows **regardless** for scheduled replies and stores reminder choices on the local draft. Its attachment adapter currently uploads with XHR. A later compose round will adopt the reconciled reminder fields, `abortOnReply`, service-owned `undoUntil` and `Client.upload`. [Server consumer follow-ups](../../../../server/HANDOFF-RECONCILE.md#consumer-follow-ups)
- Direct Discard asks for confirmation as requested. The recovered app reserves that alert mainly for snippet edits. Escape saves an edited draft and discards a pristine draft. The AI entry accepts a prompt locally. Team sharing, Smart Send suggestions, calendar availability and provider-specific alias authorization need their corresponding host features.
- The recipient picker omits persistent suggestion exclusion and right-sidebar contact previews. Dragging between lists moves chips to the end of the target list. Complete the shell's contact focus integration and pixel comparison against the original app when integrating the panes.
- The preview imports `@ultrahuman/ui/styles.css`. Production inherits the host’s theme and registered fonts. Compose uses catalog glyphs, the kit sender selector, shortcut hints and the account feedback queue.
- Web TypeScript checks enable `allowImportingTsExtensions` because mail-render exports TypeScript source with explicit extensions. The root lockfile includes the Squire engine, lazy-loaded emoji dictionary and Playwright Core. Core types, renderer data hooks and shell entry points have no compose-owned edits.
