# Compose editor

Branch `codex/compose-editor` contains the compose feature and standalone preview. It includes `main` through `9966a51`, including the reviewed mail-render implementation.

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

All four checks passed after merging the mail-render review. The web suite has 19 passing tests, including nine compose tests. All 122 mail-render tests also passed. The smoke script starts its own Vite server and drives Chrome through real iframe selections, formatting, snippet and emoji insertion, signature switching, attachment selection, image paste, scheduling, undo, instant submission, quoting and presentation changes. Set `CHROME_BIN` if Chrome or Chromium is installed outside the detected paths. The normal web production build retains its existing entry. The preview is a separate development entry.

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

- Autosave uses the data layer's 400 ms debounce. Sending flushes the latest edit and checks the specific save job before dispatching. A failed save leaves the editor available. The current send ticket has no inverse. A ten-second local postponement provides Undo and Instant Send before dispatch. A ticket that supports undo is honored through its expiry. Quitting the renderer during local postponement leaves a saved draft. Durable postponed sends require a service-owned send/cancel window.
- A scheduled send persists `scheduledSendAt` and passes `sendAt` to the modifier. The service accepts a time but has no conditional-delivery field. The reply schedule condition therefore shows **regardless**. Add `abortOnReply` to the shared draft, modifier, service schema and scheduler before enabling **if no reply** for scheduled delivery. Both reminder conditions work with the existing `remind` modifier.
- Reminder selections are attached to the renderer's draft object during editing. The service draft schema currently strips those extra fields. Persist reminder time and condition in shared Draft to survive a service round trip. For new mail with a reminder, compose waits for the provider-assigned thread ID from the saved draft before sending. The fake server supplies such an ID only for an existing conversation.
- The file upload adapter uses the service's binary `POST /api/:account/attachments` route. XHR supplies upload progress. Consolidate this in the renderer API client when it gains a binary upload method. The returned attachment metadata is saved in the draft. Live OAuth delivery and real-provider uploads were outside the fake-server verification.
- Direct Discard asks for confirmation as requested. The recovered app reserves that alert mainly for snippet edits. Escape saves an edited draft and discards a pristine draft. The AI entry accepts a prompt locally. Team sharing, Smart Send suggestions, calendar availability and provider-specific alias authorization need their corresponding host features.
- The recipient picker omits persistent suggestion exclusion and right-sidebar contact previews. Dragging between lists moves chips to the end of the target list. Complete the shell's contact focus integration and pixel comparison against the original app when integrating the panes.
- The preview loads the ignored development copy of the spec tokens or the UI workspace styles when present. For a fresh checkout before the UI merge, copy `/root/projects/Ultrahuman/docs/spec/tokens.css` to `apps/web/src/components/compose/_tokens.dev.css` for token-exact preview colors. The production component relies on the host theme. When the UI kit lands, import `@ultrahuman/ui/styles.css` at shell boot and supply the Origin theme attributes. Local icons in icons.tsx use paths from the same extracted Origin/legacy catalog as the sibling UI kit. Replace the local exports with matching `@ultrahuman/ui/icons` exports and pass currentColor explicitly. No desktop screenshot diff or exact pixel-parity claim accompanies this branch.
- Web TypeScript checks enable `allowImportingTsExtensions` because mail-render exports TypeScript source with explicit extensions. The root lockfile includes the Squire engine, lazy-loaded emoji dictionary and Playwright Core. Core types, renderer data hooks and shell entry points have no compose-owned edits.
