# 15 — AI Features (Ultrahuman spec, reverse-engineered from Superhuman build 38dcdc18d91b0a52a609 / 2026-11-20)

Companion to `02-design-tokens-themes.md` (origin tokens), `05-compose-editor.md` (editor host), `04-thread-pane-messages.md` (thread pane host), `06-keyboard-shortcuts-commands.md`.
Source anchors are given as `page.js:LINE` / `css:LINE` into `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` and `web_style.page.css`.

---

## 1. Purpose & scope

This document is the UX contract for every AI-branded surface in the client so the clone can render identical UI, drive identical state machines, and later back them with any LLM/agent API. Covered:

| Area | Superhuman component(s) | Clone module |
|---|---|---|
| Write with AI (compose prompt, Instruct/edit, transforms: Improve writing / Fix spelling / Shorten / Lengthen / Simplify / Rewrite in my voice) | `AIPrompt*`, `AIPromptInput*`, `AIPromptText`, `AI-stop-button`, `TextFormatter-button-ask-ai`, `ComposeForm-icon-ai` | `ai/compose-prompt` |
| Ask AI (sidebar chat agent, history, cards, sources, citations) | `AISidebar*`, `AIAgent*`, `AIAgentCreateDraft*`, `AIAgentCreateEvent`, `AIAgentCard-*`, `SemanticSearch*`, `AutoCompleteItem-AI` | `ai/ask-ai` |
| Thread Summary (TL;DR, one-line + multi-line) | `ThreadSummary*`, `AiTriage-dot` | `ai/thread-summary` |
| Instant Reply / Auto Draft chips under a thread | `AutoResponses*` | `ai/auto-responses` |
| Auto Draft sources debug report | `AutoDraftSourcesReport*` | `ai/auto-draft-sources-report` |
| AI Home (task feed) | `AIHomepage*`, `AIHomepagePersonalizeDialog*` | `ai/homepage` |
| Knowledge Base (private/team files + links) | `KnowledgeBase*`, `KnowledgeBasePane*`, `ThreadListKnowledgeBaseSeparator*` | `ai/knowledge-base` |
| MCP (token, settings dialog, `/mcp/link` auth page) | `Dialog-MCP-Settings`, `MCP-*`, `McpAuthLayout*` | `ai/mcp` |
| AI activation / setup progress / education | `AI-setup-status*`, `AI-ready-*`, `AI-education-*`, `AI-analyzing-voice`, `Dialog-AI-Activate-*` | `ai/onboarding` |
| Agent sessions (local SQLite + userdata sync) | `agent_sessions` table, `userdata.*AgentSession*` | `ai/sessions` |
| Translation (detect language before WWAI) | `translate.detectLanguage` | `ai/translate` |

Out of scope here (own specs): Auto Labels, Auto Archive, Auto Reminders, Personalization settings UI (only referenced), Auto Draft settings dialog.

Vendor note: Superhuman's copy states the backing models are OpenAI, Anthropic and Google. The clone should abstract the provider behind the `/~backend/v3/ai.*` request shapes documented in §5.

---

## 2. Component / DOM tree with class names

### 2.1 Write with AI — `AIPrompt` (page.js:307191–308560, 237755–237948)

Rendered inside the compose form body (below the editor) when opened. Two visual modes keyed by `cJ` ("drafting" → `write`, else `instruct`).

```
div.AIPrompt
└─ div.AIPrompt-border-wrapper.AIPrompt-{write|instruct}-mode[.AIPrompt-offline][.isMarketing]
   ├─ form.AIPrompt-form                       (onSubmit = submit prompt)
   │  ├─ div.AIPrompt-editor-wrapper
   │  │  └─ <Squire editor> shadowBodyClassName="EditorComponent-aiPrompt[ --disabled]"
   │  │        editorClassName="grammarly-desktop-disable", placeholder = §4.1.3
   │  │        (loading state swaps this for <AIAgentThinkingText>)
   │  ├─ button.Up-arrow-icon[tabindex=1]       (submit; hidden while loading)
   │  │  └─ span.SendArrowCircle > <ArrowUp icon 8x8>
   │  └─ button.AI-stop-button[aria-label="Stop response"][tabindex=2]
   │     └─ span.AI-stop-button-circle > <StopFill icon 8x8>
   ├─ hr.AIPrompt-prompt-divider               (only when a status message is shown)
   ├─ div.AIPrompt-status-message               (status / error copy)
   └─ div.AIPrompt-horizontal-menu[.filtering-change]#wwai-horizontal-menu[role=group][aria-label="AI drafting commands"]
      ├─ div.AIPrompt-horizontal-menu-scrollable   style: --fade-start-opacity/--fade-end-opacity/--fade-zone-width:16px
      │  └─ (HoverIntent wrapper) > button.AIPrompt-horizontal-menu-button[.highlighted]#wwai-button-{key}[tabindex=-1]
      ├─ span.AIPrompt-horizontal-menu-status-text  (edit-mode status)
      ├─ div.AIPrompt-horizontal-menu-divider
      └─ div.AIPrompt-horizontal-menu-fixed
         ├─ div.Feedback.AIPrompt-feedback > button.Feedback-icon.positive / .negative
         └─ button.AIPrompt-sources-link[aria-label="View sources"] "Sources"
└─ (sibling, absolutely positioned) SimpleBar.AIPrompt-example[.AIPrompt-example-agentic]
   ├─ div.AIPrompt-example-header "Example:" + button.AIPrompt-example-close
   ├─ div.AIPrompt-example-body (3 lines)
   └─ div.AIPrompt-example-footer "Hit Shift+Enter to add a new line"
```

Entry points in the compose UI:
- `div.ComposeForm-icon.ComposeForm-icon-clickable > div.ComposeForm-icon-focus.InvokeAI[.IsPersistent] > div.ComposeForm-icon-icon.ComposeForm-icon-ai` (sparkle icon, accessibilityLabel "Write with AI") — page.js:275341.
- Text-formatter (selection toolbar) buttons `div.TextFormatter-button-ask-ai.TextFormatter-button-label` — "Improve Writing" (sparkle 12px) and "Edit" (sparkle 12px; label becomes "J" while ⌘ is held). Without the highlight-actions flag only one `div.TextFormatter-button-ask-ai` with the aiCompose icon is shown — page.js:309356–309400.
- Dismissable tooltip `AI-compose-dismissable-tooltip` (title "Write with AI got an upgrade!").
- Dead/legacy classes still shipped in CSS for this surface: `AIPrompt-submit-button` / `AIPrompt-submit-icon` (old 18px submit), `AIPrompt-error` (old inline error line) — no JS references in this build (values in §3.9).
- Not part of WWAI despite the prefix: `AIPromptInput-container[--gradient]` / `AIPromptInput-textarea` / `AIPromptInput-letter-counter` / `AIPromptPreview-container` / `AIPromptPreview` are the Auto Draft settings "AI Prompt" + "Preview" editor for EA-scheduling replies (page.js:329656; textarea placeholder 'Describe how you want to reply. Use "quotes" for exact wording and {teammate} to include the selected name.', maxLength 1000, counter shown past 950; preview is a read-only textarea fed by `autoDrafts.previewEAScheduling`, placeholder "Add more context to generate a preview.", spinner label "Loading preview"). Styles in §3.9.

### 2.2 Ask AI — `AISidebar` (page.js:304410–304640) hosting `AIAgent` (page.js:289990–290300)

Lives in the left pane (`leftPane.activePanel = "askAI"`), focus region `SIDEBAR_AI_AGENT`.

```
<FocusRegion>.AISidebar[.AISidebar-InboxZero][.active][.isCreatingEvent]
├─ div.AISidebar-header
│  ├─ div.AISidebar-header-title "Ask AI"
│  └─ div.AISidebar-header-icons
│     ├─ div.AISidebar-header-icon#AISidebar-header-new-chat   (hidden on page=empty)
│     ├─ div.AISidebar-header-icon#AISidebar-header-history    (hidden when 0 sessions)
│     └─ div.AISidebar-header-icon#AISidebar-header-close
├─ [page=empty]
│  ├─ div.AISidebar-empty-state[.atInboxZero]
│  │  ├─ div.AISidebar-empty-state-star > <SparkleGlyph 54x54>
│  │  ├─ div.AISidebar-empty-state-title "What can I help you with today?"
│  │  ├─ <AIAgentInput> (see below) placeholder "Find, write, schedule, or ask anything..."
│  │  ├─ div.AISidebar-empty-state-disclaimer (only while backfill in-progress)
│  │  └─ div.AISidebar-empty-state-placeholders > button.AISidebar-empty-state-placeholder-item ×3
│  └─ p.AISidebar-attachment-announcement "New: Ask AI can now read email attachments"
├─ [page=chat]  <AIAgent agentStateLocation="sidebarAIAgent">
│  ├─ SimpleBar.AIAgent-chat[.atInboxZero][.extraBottomPadding]
│  │  └─ per context item, per message:
│  │     div.AIAgent-message[.trim-bottom-padding][.first-answer-padding]#{contextId}-{msgIndex}
│  │     ├─ (type=question) div.AIAgent-message-question > div[innerHTML=renderedContent]
│  │     └─ (type=answer) div.AIAgent-message-answer[.loading][.streaming][.stopped][.trim-*-padding]
│  │        ├─ div.AIAgent-thinking-toggle (sidebar only, when thinkingContent)
│  │        │  ├─ <AIAgentThinkingText clickable>  |  div.AIAgent-thinking-text-content.AIAgent-thinking-text-clickable "Done thinking"
│  │        │  └─ div > div.AIAgent-message-thinking-content[innerHTML]
│  │        ├─ <AIAgentThinkingText> (while nothing rendered yet)
│  │        ├─ div.AIAgent-message-answer-content[innerHTML] (markdown→HTML; citations become
│  │        │     span.AIAgent-citation.bubble[data-citation][data-answer-index][data-message-index],
│  │        │     wrapped in span.AIAgent-citation-nowrap / span.AIAgent-citation-group)
│  │        └─ div.AIAgent-answer-sources[.expanded][.hide]
│  │           ├─ div.AIAgent-answer-sources-actions > div.AIAgent-answer-sources-actions-wrapper
│  │           │  ├─ button.AIAgent-answer-sources-copy-button > div.icon-copy (Copy 12px)
│  │           │  ├─ div.Feedback.AIAgent-answer-feedback
│  │           │  └─ button.AIAgent-answer-sources-expand-button[.expanded][.caps] "Sources" + div.icon-arrow (chevron)
│  │           └─ <AIAgentSourcesList> div.AIAgent-answer-sources-container > div.AIAgent-answer-sources-group
│  │                 button.AIAgent-answer-sources-row[.highlighted][.active][.calendar]
│  │                 ├─ div.AIAgent-answer-sources-row-background
│  │                 ├─ span.AIAgent-sources-row-citation.bubble {index}
│  │                 ├─ div.icon (email icon)  ├─ span.name  └─ span.content
│  │     (draft card) div.AIAgent-message > div.AIAgent-message-answer.answer-card[.loading][.streaming] > <AIAgentCreateDraft>
│  │     (event card) div.AIAgent-message > div.AIAgent-message-answer.answer-card > <AIAgentCreateEvent>
│  │  └─ (isLoadingSources) div.AIAgent-message.trim-bottom-padding > div.AIAgent-message-answer.trim-bottom-padding > <AIAgentThinkingText initialPhrase="Loading sources">
│  ├─ div.AIAgent-footer[.isScrolled]
│  │  ├─ div.AIAgent-footer-chin[.atInboxZero] "Ask AI is indexing, answers may be incomplete."
│  │  └─ <AIAgentInput>
│  └─ div.AIAgent-scroll-indicator[.visible][.inputHasChin] > <ArrowDown icon> (aria "Scroll to bottom")
└─ [page=history] div.AISidebar-conversation-history[.atInboxZero]  (react-list, variable heights)
   ├─ div.AISidebar-conversation-history-item-separator  "{Month label}"      (56px)
   └─ div.AISidebar-conversation-history-item[data-session-id]                  (36px)
      ├─ div.AISidebar-conversation-history-item-title
      ├─ div.AISidebar-conversation-history-item-date
      └─ div.AISidebar-conversation-history-item-discard > <Trash icon small> (aria "Discard conversation")
```

`AIAgentInput` (page.js:288860–289000):
```
div.AIAgent-input-container[.focused][.inSidebar][.offline][.atInboxZero]
├─ (sidebar) SimpleBar.AIAgent-input-editor-scroll > <Squire editor editorClassName="AIAgent-input" shadowBodyClassName="SemanticInput[.hide][.inSidebar][.atInboxZero]">
├─ button.AI-send-button.Up-arrow-icon[.inSidebar][.atInboxZero][.offline][aria-label="Send message"][tabindex=2] > span.SendArrowCircle
└─ button.AI-stop-button[.inSidebar][.atInboxZero][data-test-id="ai-agent-stop-button"]
```
`SemanticInput-mention` spans (`<span class="SemanticInput-mention" contenteditable="false" data-email data-name>@Name</span>`) are used for @-contact mentions in the input.

`AIAgentCreateDraft` card (page.js:286712–287060):
```
div.AIAgentCreateDraft-wrapper[.atInboxZero][.inSidebar]
├─ div.AIAgentCreateDraft[.AIAgentCreateDraft-collapsed]
│  ├─ div.AIAgentCreateDraft-header
│  │  ├─ div.AIAgentCreateDraft-reply-header-row "Replying to: " + a.ThreadLink[role=button][aria-label="Open thread"]{subject}
│  │  ├─ div.AIAgentCreateDraft-{recipients|reply-header}-row  (To / Cc / Bcc; label in div.AIAgentCreateDraft-recipients-label for new drafts; "To: " inline for replies; contacts formatted "firstname" for replies, "fullname-for-all" otherwise)
│  │  └─ div.From.AIAgentCreateDraft-from[.isReply]  (only when >1 alias; label "From: " for replies, "From" otherwise)
│  ├─ div.AIAgentCreateDraft-subject {subject}  (new drafts only)
│  └─ div.AIAgentCreateDraft-body[innerHTML=sanitized body]
├─ button.AIAgentCreateDraft-toggle-button "Show more ▾" / "Show less ▴"  (when body overflows)
└─ <DraftActionButtons>
   ├─ div.AIAgentCard-actions
   │  ├─ div.Feedback.AIAgentCard-feedback (thumbs; opens AI_AGENT_CREATE_DRAFT_FEEDBACK dialog)
   │  ├─ {sourcesButton}  (button.AIAgent-answer-sources-expand-button.caps "Sources")
   │  ├─ div.AIAgentCard-button-container
   │  │  ├─ button.AIAgentCard-button.secondary "Send"           (only for insert/create states)
   │  │  └─ button.AIAgentCard-button[.disabled] {primary label}
   │  └─ hr.AIAgentCard-separator (display:none)
   └─ {sourcesList}
```
`AIAgentCreateEvent` card reuses `EventDetails-row` markup (when / where / attendees / color / description) and `AIAgentCard-actions` with buttons `secondary "Edit"` + primary `"Save"` → `"Saved"` (disabled).

Search-bar entry (page.js:359155): `div.SearchHistory-item.SearchHistory-item-ai[.isSelected] > span.AutoCompleteItem-AI "Ask AI"` followed by text "Skip the search. Just ask AI.". The inline search result variant (`ShowSemanticSearchResult`, full-height pane replacing the thread list) uses:
```
div.SemanticSearch-result
├─ div.SemanticSearch-result-content (scroll area)
│  ├─ div.SemanticSearch-result-question {query}
│  ├─ div.SemanticSearch-result-answer
│  │  ├─ div.SemanticSearch-result-answer-content (gradient border, markdown HTML, citations)
│  │  ├─ div.SemanticSearch-result-answer-actions-wrapper > div.SemanticSearch-result-answer-actions
│  │  │  ├─ button.SemanticSearch-result-answer-copy-button + div.Feedback.SemanticSearch-answer-feedback
│  │  └─ div.SemanticSearch-answer-sources[.hide]
│  │     ├─ div.SemanticSearch-answer-sources-actions > div > div.SemanticSearch-answer-sources-actions-wrapper > button.SemanticSearch-answer-sources-expand-button "Sources"
│  │     └─ div.SemanticSearch-answer-sources-container > div.SemanticSearch-answer-sources-container-content
│  │        ├─ div.SemanticSearch-answer-sources-header (optional group label)
│  │        └─ button.SemanticSearch-answer-sources-row[.highlighted][.active] > span.SemanticSearch-sources-row-citation.bubble + icon + span.name + span.content
│  ├─ div.SemanticSearchCreateEvent > div.SemanticSearchCreateEvent-eventContainer (event card variant, EventDetails rows)
│  └─ div.SemanticSearch-result-suggestion-container > button.SemanticSearch-result-suggestion ×n (follow-ups from ai.semanticSearchProxy.suggestions)
└─ div.SemanticSearch-result-footer > input.SemanticSearch-result-input (follow-up question)
```
Values in §3.10.

### 2.3 Thread Summary — `ThreadSummary` (page.js:324505–324815)

Rendered in the thread pane header area, directly under the subject.
```
div.ThreadSummary[.isSummaryExpanded][.isSummaryLoading]
├─ (loading)  div.ThreadSummary-header > span "Summarizing…"
└─ div
   ├─ div.ThreadSummary-header
   │  ├─ div.ThreadSummary-label-container
   │  │  └─ <HoverTrigger tooltip> button.ThreadSummary-button[.showExpandSummaryTooltip]
   │  │     ├─ label {collapsed: singleLine | expanded: "Summary"}
   │  │     ├─ div.ThreadSummary-toggle-icon[.showExpandSummaryTooltip] > chevron (aria "Expand summary"/"Collapse summary")
   │  │     └─ div.ThreadSummary-expand-summary-tooltip (fixed; DismissableTooltip title "TL;DR")
   │  │        └─ p > span.ThreadSummary-tooltip-education "Hit" <Key I> "in any conversation" <br> " for a detailed summary."
   │  └─ (expanded) button.ThreadSummary-clipboard-icon > clipboard icon (aria "Copy summary", tooltip "Copy")
   └─ (expanded) div.ThreadSummary-multiline-summary
      └─ SimpleBar.ThreadSummary-scroll-bar
         ├─ div.ThreadSummary-summary[innerHTML]   (ul/li; a; span.sh-date[data-date-isostring])
         └─ div.Feedback (unless feedbackSent)
```

### 2.4 Instant Reply / Auto Draft chips — `AutoResponses` (page.js:321000–321670)

Rendered at the bottom of the last message in the thread pane (above / replacing the reply bar), focus region `AUTO_RESPONSES`.
```
div.AutoResponses.AutoResponses-persistentChevron
├─ <FocusRegion region=AUTO_RESPONSES>
│  └─ div.AutoResponses-options
│     ├─ div.AutoResponses-chips
│     │  ├─ (instantEventResponse) div.HoverIntent.AutoResponses-short-wrapper > button.AutoResponses-short > span.AutoResponses-short-text
│     │  └─ per response i: div.HoverIntent.AutoResponses-short-wrapper
│     │     ├─ button.AutoResponses-short[.AutoResponses-short-active]
│     │     │  ├─ span.AutoResponses-short-text {short, trailing "." stripped}
│     │     │  └─ div.AutoResponses-short-caret[.AutoResponses-short-caret-visible][.AutoResponses-short-caret-open][aria-hidden] > chevron 14px (aria "Show response options")
│     │     ├─ (dropdown open) <Tethered> <FocusRegion AUTO_RESPONSES_DROPDOWN_MENU_{i}>
│     │     │  └─ div.AutoResponses-short-hover-dropdown-menu[.isMarketing] > div.AutoResponses-short-hover-dropdown
│     │     │     ├─ div.AutoResponses-short-hover-dropdown-item[.highlighted] > span "Sources" [+ icon 14px]
│     │     │     ├─ div.AutoResponses-short-hover-dropdown-item.positive-feedback > span "Good response " 👍14px
│     │     │     └─ div.AutoResponses-short-hover-dropdown-item.negative-feedback > span "Bad response " 👎14px
│     │     └─ (sources popover) div.AutoResponses-sources-popover > div.AutoResponses-sources-popover-items
│     │           > div.AutoResponses-sources-popover-item-container > div.AutoResponses-sources-popover-item
│     │             (-item-header-container > -item-header > -item-icon > -item-icon-image; -item-type; -item-date; -item-title; -item-snippet)
│     │           + div.AutoResponses-sources-popover-go-connectors-cta (-text "Connect apps for smarter Auto Drafts", -icons > -icon[.--fills-badge], -external-icon)
│     └─ div.AutoResponses-exposedFeedback (flag) > span "How is this draft?" + div.Feedback.AutoResponses-exposedFeedback-buttons
│  └─ div.AutoResponses-long > span[innerHTML=long]   (preview of hovered/focused chip when no draft exists)
└─ div.AutoResponses-loading "Refreshing…"
```

### 2.5 AI Home — `AIHomepage` (page.js:353516–354120)

```
SimpleBar.AIHomepage
└─ <FocusRegion AI_HOMEPAGE ignoreTab>.AIHomepage-content[tabindex=-1]
   ├─ div.AIHomepage-header "{Good morning|Good afternoon|Good evening}, {firstName}"
   └─ div.AIHomepage-sections
      ├─ section.AIHomepage-section > h2.AIHomepage-section-header "Priority" > div.AIHomepage-section-content[.priority]
      │  └─ cards | p.AIHomepage-empty-state "All clear. You're right on track!"
      ├─ section.AIHomepage-section > h2 "Suggested" > div.AIHomepage-section-content
      │  └─ div.AIHomepage-task-group > h3.AIHomepage-task-group-header {date label} > cards
      │     | p.AIHomepage-empty-state "Nothing else needs your attention right now."
      └─ div.AIHomepage-focus-highlight[.suggested][.reordering][aria-hidden]   (CSS anchor-positioned highlight)
card: div.AIHomepage-card[.isFocused][.isNew][role=button][tabindex]
├─ div.AIHomepage-card-title
│  ├─ span.AIHomepage-card-title-text {title}
│  ├─ span.AIHomepage-card-title-time {relative time}   (hidden when focused)
│  └─ (focused) div.AIHomepage-card-actions
│     ├─ button.AIHomepage-card-button.checkmark (tooltip "Mark Done  E")
│     ├─ button.AIHomepage-card-button.remove    (tooltip "Remove  #")
│     └─ span.AIHomepage-card-personalize > Dropdown(dropdownClassName="AIHomepage-personalize-menu", aria "Personalize Home")
│        activator button.AIHomepage-card-button.personalize > span.AIHomepage-card-personalize-icon (👍 + 👎 small)
│        items: "Show more like this" | "Show less like this"   (active row .origin-menu-item.AIHomepage-menu-item-active: bg hsl(220,45%,97%) / #464b53 / var(--origin-color-background-brand-subdued), css:148277)
└─ div.AIHomepage-card-description {description}
dialog: Dialog.AIHomepagePersonalizeDialog header "Personalize Home"
├─ p.AIHomepagePersonalizeDialog-description "Describe emails, topics, or senders you’d like to see {more|less} often."
├─ <PersonalizationEditor wrapperClassName="AIHomepagePersonalizeDialog-input" placeholder="Add a preference" maxLength=500>
├─ div.AIHomepagePersonalizeDialog-error
└─ div.AIHomepagePersonalizeDialog-actions > Button subdued "Cancel" + Button primary.primaryAction "Save"
```

### 2.6 Knowledge Base (page.js:289322–289600, 355225–355310, 357000–357060, 379040–379275, 424926–425020)

Thread-list view when the matcher is `isKnowledgeBase()`:
```
div.ThreadListKnowledgeBaseSeparator[.isFirst][data-kb-section=team|private]
├─ span.ThreadListKnowledgeBaseSeparator-SectionTitle {"Private Knowledge" | "Team Knowledge"; non-team accounts get a single "Knowledge Base" section}  (titles from `segmentForKnowledgeBase`, page.js:290486; `data-kb-section` = private|team; the team separator is omitted for non-team / bundle accounts that are not on a team)
├─ div.ThreadListKnowledgeBaseSeparator-ActionButtonContainer[aria-hidden]
├─ div.ThreadListKnowledgeBaseSeparator-Metadata[data-type=file_type]  > span.-Metadata-Text[.not-interactable] "Type " + span.-SortedArrow[.flipped]
├─ div.ThreadListKnowledgeBaseSeparator-Metadata[data-type=updatedAt] > "Updated "
└─ div.ThreadListKnowledgeBaseSeparator-Metadata[data-type=author]    > "Owner "   (team only sortable)
div.KnowledgeBaseListItem#ThreadListItem-{id}[.KnowledgeBaseListItem-empty][.-transition-in|-out]
└─ div.KnowledgeBaseListItem-first-row
   ├─ div.KnowledgeBaseListItem-from > div.KnowledgeBaseListItem-from-label.KnowledgeBaseListItem-from-label-font > span {name|"-"}
   ├─ div.KnowledgeBaseListItem-summary-snippet
   │  ├─ (enqueued) span.KnowledgeBaseListItem-spinner > <Spinner small aria "Syncing">
   │  ├─ (error)    span.KnowledgeBaseListItem-error {error copy}
   │  └─ div.KnowledgeBaseListItem-summary {entitySummary|"-"}
   ├─ div.KnowledgeBaseListItem-metadata.KnowledgeBaseListItem-type.KnowledgeBaseListItem-type-{url|attachment|text|unknown}
   │  └─ div.KnowledgeBaseListItem-filetype[.KnowledgeBaseListItem-filetype-{link|document|presentation|pdf|text}] {"Link" | ext | "File" | "Text"}
   ├─ div.KnowledgeBaseListItem-metadata.KnowledgeBaseListItem-updatedAt > span.KnowledgeBaseListItem-updatedAt-text {relative|"-"}
   └─ (team users) div.KnowledgeBaseListItem-metadata.KnowledgeBaseListItem-owner > <Contact fullname-excluding-me>
div.KnowledgeBaseEmptyState > div.KnowledgeBaseEmptyState-copy … span.KnowledgeBaseEmptyState-copy-link
```
Right-pane helper (`div.MultiSelectShortcuts`): `div.KnowledgeBasePane-header "Knowledge Base" + Tag "Beta" (.KnowledgeBasePane-header-tag)`, `div.KnowledgeBasePane-sidebar-content > div.KnowledgeBasePane-description-wrapper > div.KnowledgeBasePane-description > p×2`, `div.KnowledgeBasePane-examples > div.KnowledgeBasePane-examples-header "Examples to add:" + div.KnowledgeBasePane-examples-item (img.emoji + span) ×5`, `div.KnowledgeBasePane-keycodes > div.KnowledgeBasePane-keycode-row (span.description + span.keyCode > KeyCode.blue > Key.Key-knowledge-base-sidebar-shortcut)`, `div.KnowledgeBasePane-personalization-link > p`.

Dialog (`Dialog.KnowledgeBaseDialog[.KnowledgeBaseDialog-new|.KnowledgeBaseDialog-edit][.isOwnedByMe]`): new-link mode → `input.Dialog-input[placeholder="Enter Link"]`, `div.KnowledgeBaseDialog-description > p×2`, `div.KnowledgeBaseDialog-share > div.KnowledgeBaseDialog-share-label > span "Share with team" + div.KnowledgeBaseDialog-share-toggle > slider`, `div.Dialog-action-container > button.Dialog-action.isPrimary "Add Link"`. Edit mode → header `"Private Knowledge" | "Team Knowledge"`, `div.KnowledgeBaseDialog-name-section > h2.Section-header "Name" + input.Dialog-input[placeholder="Enter Name"] | div.KnowledgeBaseDialog-nonEditable-name`, `div.KnowledgeBaseDialog-summary`, `div.KnowledgeBaseDialog-metadata[.is-empty] > div.KnowledgeBaseDialog-metadata-detail (h2 "Updated"/"Owner" + div)`, `div.KnowledgeBaseDialog-description-secondary[.is-attachment]`, `button.KnowledgeBaseDialog-link-container > div.-link-name + div.-link + div.-link-description "Includes this page and all subpages"`, `div.KnowledgeBaseDialog-error`, share toggle, actions `button.Dialog-action.isTertiary "Delete"` + `button.Dialog-action.isPrimary "Save"`.

### 2.7 MCP

Settings dialog (page.js:379283–379360): `Dialog.Dialog-MCP-Settings header="MCP"` → `div.Dialog-subheader`, `ul.Dialog-list > li×4`, `div.MCP-multi-account-note`, `hr`, `div.Dialog-section "Connect with one-click"`, `div.MCP-connectors-container > a.connector-button (img 20px + span.label)` ×2 (Claude, ChatGPT), `div.Dialog-section "Or, add it to any AI tool"`, `ol.Dialog-list > li + div.copy-text-box (span.copy-text {url} + CopyButton.copy-button clipboard icon) + li + li`, `div.Dialog-action-container > a.Dialog-action "Learn more"`.

`/mcp/link` page (page.js:205487–205620, 333490–333600):
```
div.McpAuthLayout-stage
└─ div.McpAuthLayout-reveal | div.McpAuthLayout.McpAuthLayout-loading.Theme-light > div.McpAuthLayout-spinner
   div.McpAuthLayout.Theme-light[data-origin-theme=superhuman][data-origin-mode=light]
   ├─ div.McpAuthLayout-panel
   │  ├─ div.McpAuthLayout-content
   │  │  ├─ div.McpAuthLayout-header > <Mark 46x46>.McpAuthLayout-mark + div.McpAuthLayout-info > h1.McpAuthLayout-heading + div.McpAuthLayout-subtext
   │  │  ├─ div.McpAuthLayout-actions > (div.McpAuthLayout-spinner | button.McpAuthLayout-button {label} | button.McpAuthLayout-button ×providers (Logo.McpAuthLayout-button-icon 20px + label))
   │  │  ├─ div.McpAuthLayout-footer {text}
   │  │  └─ div.McpAuthLayout-trusted.McpAuthLayout-trusted--carousel > div.-trusted-label "Trusted by teams at" + div.-carousel[aria-label="Customer logos"] > div.-carousel-track > div.-carousel-group ×2 > img.-trusted-logo
   │  └─ div.McpAuthLayout-notice > Banner warning "Didn’t start this sign-in? Don’t continue — email security@superhuman.com"
   └─ div.McpAuthLayout-aside
      ├─ (social proof) div.McpAuthLayout-quote-glass + blockquote.McpAuthLayout-quote > img.-quote-logo + div.-quote-content > p.-quote-text + div.-quote-attribution > img.-quote-avatar 48px + div > p.-quote-name + p.-quote-role
      └─ (default) div.McpAuthLayout-trusted > div.-trusted-label + div.-trusted-logos > img.-trusted-logo
```

### 2.8 AI activation / setup / education (page.js:274720–274900, 366700–366830, 425440–425790)

- `RightPane-nudge.AI-setup-status[.show][.completed][.AI-education-content-container] > div.RightPane-nudge-container.AI-setup-status-container` containing one of: progress (`span.AI-setup-status-progress > <ProgressRing r=14 stroke=2 progress=45>` + `span.AI-setup-status-tooltip-copy` + `button.Nudge-close.AI-setup-status-close`), basic-complete (`div.AI-ready-content > h1.AI-ready-content-header (img.emoji rocket + text) + button.AI-ready-content-close + p + p (span.AI-ready-content-key ×n) + img.AI-ready-image + button.AI-ready-button "Try it!" + img.emoji sparkle`), Ask-AI-complete (same shell), education (`div.AI-education-content > h1.AI-education-content-header + button.AI-education-content-close + div.AI-education-content-body > div.AI-education-content-intro (p×2) + div.AI-education-content-callout ×3 (span icon + div.AI-education-content-callout-text > h2.AI-education-content-callout-heading [+ Tag.AI-education-content-tag / span.AI-education-content-new-badge "New"] + span text) + div.AI-education-content-button > button.AI-ready-button`).
- Writing-style analysis nudge: `div.RightPane-nudge.AI-analyzing-voice > div.RightPane-nudge-container.AI-analyzing-voice[.AI-analyze-failed] > span.Nudge-Icon.AI-analyzing-voice[.Progress-ring] (ProgressRing | span.Animated-checkmark-container) + span.AI-analyze-tooltip-copy + button.Retry "RETRY" + div.Nudge-close.AI-analyzing-voice`.
- Activation dialog (`AI_ACTIVATE`, page.js:366706): `Dialog.Dialog-AI-Activate > button.Dialog-AI-Activate-close + h1.Dialog-AI-Activate-header {title} img.emoji + div.Dialog-AI-Activate-feature-group > section.Dialog-AI-Activate-feature[.highlight] ×n (h2 {name} img.emoji [+ Tag.Dialog-AI-Activate-tag] + p + p.secondary "Included in Business plan") + div.Dialog-AI-Activate-actions > button.Dialog-AI-Activate-button ×2 + div.Dialog-AI-Activate-disclaimer`.
- `Dialog-AI-Opt-In` (css:132866; 340px, padding `12px 24px 12px 16px`, header 14px) has no JS reference in this build — legacy opt-in dialog, keep as dead CSS.
- Feedback dialogs share `Dialog.Dialog-Feedback` (header "Thank you for your feedback!", `hideClose`) → `div.Dialog-fields-container > div.Dialog-field > label.Dialog-field-label "What issues did you notice?" + (div.FeedbackDialog-checkbox-item > div.FeedbackDialog-checkbox-label {label} + Checkbox.FeedbackDialog-checkbox) ×n` (older dialogs use `div.FeedbackDialogCheckbox > div.FeedbackDialogCheckbox-label + div.FeedbackDialogCheckbox-container > Checkbox`), `div.Dialog-field > label "Comments" + input#comments.Dialog-input[placeholder="Anything else we should know?"][maxLength=2000]`, permission row "Share this conversation's contents with Superhuman" (checked by default), `div.Dialog-action-container > button.Dialog-action.isSecondary.cancel "Cancel" + button.Dialog-action.isSecondary "Skip" + button.Dialog-action.isImmersive "Send"`. `Enter` in the comments box sends, `Esc` closes; checkbox rows toggle on `Enter`/`Space`. Option lists are in §4.11.

### 2.9 Auto Draft Sources report (page.js:344478–344580)

```
div.AutoDraftSourcesReport
├─ dl.AutoDraftSourcesReport-meta > (dt.AutoDraftSourcesReport-meta-label + dd.AutoDraftSourcesReport-meta-value) ×6
└─ p.AutoDraftSourcesReport-empty | section.AutoDraftSourcesReport-chip ×n
   ├─ h3.AutoDraftSourcesReport-chip-title  'Chip {i+1}[ (active)]: “{short}”'
   ├─ div.AutoDraftSourcesReport-chip-attrs 'source={source} · hasRetrievals={bool} · {n} synced source[s]'
   └─ p.AutoDraftSourcesReport-empty | ol.AutoDraftSourcesReport-sources > li.AutoDraftSourcesReport-source
      ├─ div.AutoDraftSourcesReport-source-title > span.AutoDraftSourcesReport-source-type {type} + " " + {title} + span.AutoDraftSourcesReport-source-date " · {date}"
      ├─ div.AutoDraftSourcesReport-source-locator "{k}={v} …" (and "iconUrl=…")
      └─ div.AutoDraftSourcesReport-source-snippet
```

### 2.10 AI triage summary (page.js:370590–370700)

Rendered in the message bar / quick-tips strip of the thread pane (`.MessageBar .QuickTips-ai-triage`) for the actionable thread when `thread.superhumanData.triageSuggestion` exists.
```
(AITriageContainer, props {viewState, threadId, actionLocation, isLoading←aiTriageActive.isLoading})
├─ (isLoading) div "Refreshing…"
├─ {text}  = taskDescription, or summary.singleLine when category is FYI/Promotional, taskDescription is empty / "no tasks", or actionType is "no action"
└─ (text ≤ 80 chars and actionLocation !== "bar") span.AiTriage-dot "·" + hint with Key.Key-ai-triage-summary:
     "Review, then Mark Done with" <E> | "Hit" <⌘><U> "to unsubscribe." | "Hit" <⌘><O> "to open the link." | "Hit" <enter> "to reply." | "Hit" <E> "to Mark Done."
(no suggestion) "There is no triage content for this email."
```
Behavior and feedback dialog in §4.10.

---

## 3. Visual spec tables

All typography uses the app body stack: legacy themes `"Superhuman Adelle", color-emoji-override, sans-serif, …`; origin themes (`.Theme-light/.Theme-dark:not(.Theme-legacy-origin)`) prepend `SuperMailSans`. Every text style has the `@media(max-resolution:1dppx)` bump of `+1px` font-size (letter-spacing `.005em` for 12px, `0` for ≥14px). Column key: **Snow** = `.Theme-snow` legacy light, **Carbon** = `.Theme-carbon` legacy dark, **Light/Dark** = origin `.Theme-light` / `.Theme-dark` (token).

### 3.1 AI gradient tokens (css:100662–100673)

| Token | Snow / Carbon | Light / Dark (origin) |
|---|---|---|
| `--ai-gradient` | `linear-gradient(134deg, rgba(28,175,255,1) 20%, rgba(225,163,240,1) 62.3%, rgba(255,178,122,.9) 100%)` | `linear-gradient(to right, var(--origin-blue-30), var(--origin-mulberry-30), var(--origin-purple-40))` |
| `--ai-instruct-gradient` | `linear-gradient(134deg, rgba(223,119,233,1) 33.21%, rgba(255,178,122,.9) 87.49%)` | `linear-gradient(to right, var(--origin-mulberry-30), var(--origin-purple-40))` |
| `--ai-conic-gradient` | `conic-gradient(from var(--angle), rgba(255,178,122,.9), rgb(225,163,240), rgb(28,175,255), rgba(255,178,122,.9))` | `conic-gradient(from var(--angle), var(--origin-blue-30), var(--origin-mulberry-30), var(--origin-purple-40), var(--origin-blue-30))` |

Gradient-border technique (used by `.AIPrompt-border-wrapper`, `.SemanticSearch-result-answer-content`, auto-draft settings): `border: 1px solid transparent; background: linear-gradient(<bg>,<bg>) padding-box, var(--ai-gradient) border-box;` where `<bg>` = `white` (Snow) / `#2f3237` (Carbon, `#27292d` or `rgb(54,58,64)` in other hosts) / `var(--origin-color-background-base-default)` (Light/Dark) / `#ececec` (`.isMarketing`).

Other AI gradients: `.AIAgent-title` text `linear-gradient(96.61deg, #1cafff -30.55%, #e1a3f0 30.32%, rgba(255,178,122,.9) 109.02%)` (background-clip:text); `.AIPromptText-title` text `linear-gradient(102deg, #5cc3fa, #a87de8)`; `.AI-education-content-header` (legacy only) `-webkit-linear-gradient(left, #e39cb0, #abcef2, #b690f4)`; `SparkleGlyph` SVG gradient stops `#9E7BE0 → #8DCAF2` (x1 71.8,y1 56.8 → x2 -10.2,y2 3.5 userSpaceOnUse).

### 3.2 Write with AI prompt

| Element | Property | Snow | Carbon | Light / Dark |
|---|---|---|---|---|
| `.AIPrompt-border-wrapper` | layout | flex column, gap 4px, radius 4px, padding `7px 11px 5px 12px`, border 1px transparent, `max-height: calc(100vh - var(--thread-pane-header-height,84px) - 33px)` (desktop also `- var(--native-tabbar-height)`) | same | same |
| | color | `rgba(0,0,0,.9)` | `hsla(0,0%,100%,.9)` | `var(--origin-color-text-base-default)` |
| | default/instruct bg | `linear-gradient(white,white) padding-box, var(--ai-instruct-gradient) border-box` | `#2f3237` fill | `var(--origin-color-background-base-default)` fill |
| `.AIPrompt-write-mode` | bg | same with `var(--ai-gradient)` | same | same |
| mode switch animation | legacy only | `dissolve-write` / `dissolve-instruct` 150ms linear forwards (0%→50% crossfade between the two gradients) | `-carbon` variants | none |
| `.AIPrompt-form` | layout | flex, gap 8px, `max-height 120px`, `min-height 24px`, overflow auto, `margin-right -4px; padding-right 4px; padding-bottom 2px` | | |
| | scrollbar | width/height 11px (Carbon 12px); thumb 7px, border 2px transparent, `background rgba(0,0,0,var(--scroll-opacity))` radius 100px; `--scroll-opacity` .5 | thumb inset shadow `0 0 0 .75px hsla(0,0%,100%,.2)` | |
| `.AIPrompt-editor-wrapper>*` | | flex 1, min-width 0, `padding-right 22px` | | |
| editor text (`.AIPrompt .AIAgent-thinking-text-content`) | type | 14px / 24px / 400, top 1px | | |
| `.AIPrompt-form .Up-arrow-icon` | pos | absolute, right 4px, height 16px, align-self center; `:not(:disabled)` radius 50%, transition box-shadow 150ms | | |
| `.SendArrowCircle` | | 16×16 circle, bg `var(--origin-color-button-primary-fill-default)`, color `var(--origin-color-background-base-default)`; hover/focus bg `--origin-color-button-primary-fill-hover` | | |
| legacy arrow fills | `[fill*=red]` / `[fill*=blue]` | `#aeb1dd` / `#fff`; hover `#9ea1cc` + shadow `0 2px 4px rgba(174,177,221,.5)`; disabled opacity .4, `#e6e7f2`/`#fff` | `#a0a4d9` / `#464b53`; hover shadow `rgba(174,177,221,.2)`; disabled `#3c3e43` / `#97989a` | hover fill `var(--origin-purple-40)` |
| `.AI-stop-button` | | absolute, right 16px (`4px` inside border-wrapper; sidebar bottom 7px right 8px), height 16px, radius 50%, transition box-shadow 150ms; hover/focus shadow `0 2px 4px rgba(174,177,221,.5)` (Carbon `.3`); disabled opacity .5 | | |
| `.AI-stop-button-circle` | | 16×16 circle, bg `var(--origin-color-background-brand-default)`, color `var(--origin-color-background-base-default)` | | |
| `.AIPrompt-prompt-divider` | `hr` | theme hr (Marketing `#dadada`) | | |
| `.AIPrompt-status-message` | type/color | 12px / 16px / 400, `margin-top -4px`, `rgba(0,0,0,.5)` | (Marketing `rgba(0,0,0,.5)`) | |
| `.AIPrompt-horizontal-menu` | layout | flex, `margin: 0 -12px -8px -8px`, overflow visible | | |
| `.AIPrompt-horizontal-menu-scrollable` | | flex gap 4px, overflow-x auto (scrollbar hidden), padding `4px 12px 16px 8px`, mask `linear-gradient(to right, rgba(0,0,0,var(--fade-start-opacity)), #000 var(--fade-zone-width), #000 calc(100% - 28px), rgba(0,0,0,var(--fade-end-opacity)) calc(100% - 12px))`, transition `.15s ease-in` | | |
| `.AIPrompt-horizontal-menu-button` | type | 12px / 20px / normal, padding `3px 8px 1px`, radius `var(--origin-radius-button-small)` (legacy 2px), bg transparent, nowrap, transition all .15s | | |
| | color | `rgba(0,0,0,.55)` | `hsla(0,0%,100%,.55)` | `var(--origin-color-text-base-subdued)` |
| `.highlighted` | bg / color | `#aeb1dd` / `hsla(0,0%,100%,.98)`, shadow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` | `#a0a4d9` / `rgba(0,0,0,.95)`, shadow `… rgba(174,177,221,.2)` | `var(--origin-color-button-primary-fill-default)` / `var(--origin-color-button-primary-content-default)` |
| `.filtering-change .…-button` | | `transition: none` | | |
| `.AIPrompt-horizontal-menu-divider` | | 1×24px, margin `0 18px 8px 8px`, bg `rgba(0,0,0,.15)` | `hsla(0,0%,100%,.15)` | `var(--origin-color-border-base-default)` |
| `.AIPrompt-horizontal-menu-fixed` | | flex, column-gap 10px, padding `4px 11px 20px 0` | | |
| `.AIPrompt-sources-link` | | 12px / 20px, padding `3px 0 1px`, transparent, color `rgba(0,0,0,.55)` hover `.75` | `hsla(0,0%,100%,.55)` hover `.75` | `var(--origin-color-text-base-subdued)` |
| `.AIPrompt-horizontal-menu-status-text` | | 12px (Marketing color `var(--origin-color-text-dark-default)`) | | |
| `.AIPrompt-example` | box | absolute, `margin-top 3px`, radius 4px, padding `8px 19px 8px 12px`, width 292px (max 100%), `max-height 160px` (`100px` inside `.ComposePane-messages`), shadow `0 2px 8px rgba(0,0,0,.1)` | | |
| | bg / color | `#fff` / `rgba(0,0,0,.9)` | `#2f3237` / `hsla(0,0%,100%,.9)` | `var(--origin-color-background-base-default)` / `var(--origin-color-text-base-default)` |
| `.AIPrompt-feedback .Feedback-icon` | | 12×12 thumbs; Marketing: svg opacity .35 → hover .5, path fill `#000` / `var(--origin-color-text-dark-subdued)` | | |
| `.AI-compose-dismissable-tooltip` | | DismissableTooltip (css:26495) | | |

### 3.3 Ask AI sidebar / agent

| Element | Property | Snow | Carbon | Light / Dark |
|---|---|---|---|---|
| `.AISidebar` | | flex column, flex-grow 1, radius 4px, max-height 100%, transition `opacity 100ms, transform 100ms ease` (`.active` adds `height 300ms`) | | |
| | color | `rgba(0,0,0,.9)` | `hsla(0,0%,100%,.9)` | `var(--origin-color-text-base-default)` |
| `.AISidebar-header` | | padding `32px 20px 19px`, flex row space-between, z 1 | | |
| `.AISidebar-header-title` | | 16px / 24px / 400 (`.isInboxZero`: `hsla(0,0%,100%,.9)` / `var(--origin-color-text-light-default)`) | | |
| `.AISidebar-header-icons` | | flex, margin-top -2px, margin-right -4px (legacy -5px), column-gap 2px, max-height 24px | | |
| `.AISidebar-header-icon` | | padding 4px (legacy 5px), max-height 32px, cursor pointer; hover/focus-visible `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` | | |
| `.AISidebar-empty-state` | | absolute inset-top 0, 100%×100%, flex column centered, padding `0 20px` (`0 10px` ≤1440px) | | |
| `.AISidebar-empty-state-star` | | margin-bottom 32px; `.atInboxZero` color `hsla(0,0%,100%,.3)` | | |
| `.AISidebar-empty-state-title` | | 16px / 24px / 600, center, margin-bottom 12px, `rgba(0,0,0,.9)` | `hsla(0,0%,100%,.9)` | `var(--origin-color-text-base-default)` (`.atInboxZero` → `-light-default`) |
| `.AISidebar-empty-state-disclaimer` | | 12px / 20px / 400, margin-top 32px, center, `rgba(0,0,0,.55)` | `hsla(0,0%,100%,.55)` | `var(--origin-color-text-base-subdued)` |
| `.AISidebar-empty-state-placeholders` | | margin-top 32px, flex column, align center, gap 8px | | |
| `.AISidebar-empty-state-placeholder-item` | | 12px / 16px / 400, padding `7px 8px 5px 8px`, radius 2px, fit-content, bg `#f2f4fa`, color `rgba(0,0,0,.9)`; hover bg `#e2e6f4` | bg `#464b53`, color `hsla(0,0%,100%,.9)`; hover `#33373d` | bg `var(--origin-color-background-brand-subdued)`; hover bg `var(--origin-color-background-brand-default)` + color `var(--origin-color-text-base-inverse)` |
| `.AISidebar-attachment-announcement` | | 12px, center, `margin: auto auto 12px`, padding 4px | | |
| `.AIAgent-chat` | | flex column, flex 1, padding `0 0 8px` (`.extraBottomPadding` 20px), `scroll-behavior: smooth`; blockquote: `padding-left 1.25rem`, 1px left rule `rgb(237,237,237)`, color `rgba(0,0,0,.6)` | | |
| `.AIAgent-message` | | flex, `overflow-wrap: anywhere` | | |
| `.AIAgent-message-question`, `-answer` | | inline-block, max-width 100%, radius 4px, padding `6px 12px 4px`, bg none, border `1px solid #f1f1f3`, user-select text | border `1px solid rgba(241,241,243,.2)` | |
| `.AIAgent-message-question` | | 12px / 24px, `max-width 260px`, `margin-left auto` (right aligned); links `#54acdc` | | links `var(--origin-color-link-text-primary)` |
| `.AIAgent-message-answer-content`, `-thinking-content` | | 12px / 20px / normal; `p/ol/ul/h1-3:not(:last-child)` margin-bottom 12px; `ol/ul` padding-left 12px margin-top 4px; `li` margin-bottom 4px; `h1-h3` 12px / 24px / 600 margin-bottom 8px; `.AIAgent-break-div` line-height 12px | | |
| `.AIAgent-message-thinking-content` | | padding `5px 0 15px`, 12px / 16px / 400, `rgba(0,0,0,.7)` | `hsla(0,0%,100%,.7)` | `var(--origin-color-text-base-default)` |
| `.AIAgent-error-message em` | | italic `rgba(0,0,0,.5)` | `hsla(0,0%,100%,.5)` | `var(--origin-color-text-base-subdued)` (inbox-zero `-light-subdued`) |
| `.AIAgent-citation.bubble`, `.AIAgent-sources-row-citation.bubble` | | inline-flex 14×14 circle, font 9px, padding-top 3px, margin-left 4px, top -1px (citation `vertical-align 1px`), transition background 150ms; bg `rgba(223,225,228,.4)` hover `.8` | bg `hsla(0,0%,100%,.12)` hover `.5` | `--citation-circle-bg: var(--origin-neutral-20)` hover `--origin-neutral-30` (Dark: `-80` / `-60`) |
| `.AIAgent-answer-sources` | | flex column; `.hide` → absolute, opacity 0, no select; actions grid-rows `1fr`↔`0fr` transition `50ms ease-out`, opacity `300ms 50ms`, margin-top 8px | | |
| `.AIAgent-answer-sources-expand-button` | | flex, 12px / 16px / 600; `.caps` → `text-transform: uppercase` only under legacy themes (`.Theme-snow:not(.Theme-light)`, `.Theme-carbon:not(.Theme-dark)`, css:44494) | | |
| `.AIAgent-answer-sources-row:focus-visible` | | radius 3px, outline `var(--origin-color-border-base-active) solid 2px` (legacy `#aeb1dd`) | | |
| `.AIAgentCard-actions` | | flex space-between, gap 16px, `margin: 18px 0 8px` | | |
| `.AIAgentCard-button-container` | | flex baseline, column-gap 16px, margin-left auto | | |
| `.AIAgentCard-button` | | padding `7px 10px 5px`, 12px / 15px / 600, radius `var(--origin-radius-button-small)`, bg `#aeb1dd`, color `#fff` | bg `#aeb1dd`, color `#27292d` | bg `var(--origin-color-button-primary-fill-default)`, color `var(--origin-color-button-primary-content-default)` |
| `.AIAgentCard-button.secondary` | | no dedicated rule (inherits the primary look) except `.AIAgent-chat.atInboxZero .secondary`: bg none, color `hsla(0,0%,100%,.55)` (css:43113) | same | same |
| `.AIAgentCard-actions:has(.AIAgent-answer-sources-expand-button):has(.AIAgentCard-button.secondary)` | ≤1514px (css:42034) | `height auto; justify-content flex-start; flex-wrap wrap; margin-bottom 4px; row-gap 10px`; `.AIAgentCard-separator` becomes a visible 1px full-bleed rule (`width 110%; margin 0 -12px; order -1`; ≤1440px `108%` / `-10px`) bg `rgba(0,0,0,.09)` | `hsla(0,0%,100%,.09)` | `var(--origin-color-background-base-subdued)`; `.AIAgentCard-button-container` → `flex-basis 100%; order -1; justify-content flex-end` |
| `.AIAgent-chat .AIAgentCard-feedback .Feedback-icon` | | 20×20 hit area (`padding 4px; margin -4px`) | | |
| `.AIAgentCard-feedback` | | 12px / 16px | | |
| `.AIAgent-footer` | | z 1, padding `0 20px 16px` (`0 10px 16px` ≤1440px), border-top transparent (`.isScrolled` none) | | |
| `.AIAgent-footer-chin` | | 12px / 20px / 400, absolute, `transform: translateY(calc(-100% + 8px))`, width `calc(100% - 40px)` (−20px ≤1440), radius 4px, padding `5px 10px 12px`, bg `#f2f4fa`, color `rgba(0,0,0,.55)`; `.atInboxZero`: bg `#363a40`, radius 0, color `hsla(0,0%,100%,.55)`, SVG notches via `::before/::after` | bg `#464b53`, `hsla(0,0%,100%,.55)` | bg `var(--origin-color-background-base-accent)`, color `var(--origin-color-text-base-subdued)` |
| `.AIAgent-input-container` | | relative flex center, height 32px, padding `0 32px 0 11px`, radius 4px, border `1px solid #e6e8f0`, bg none, overflow hidden, transition box-shadow 120ms; `::before` 3px left bar (300px tall, transparent) | border `#45494e`, bg `#2d2f34` | bg `var(--origin-color-background-base-default)` |
| `.inSidebar` | | height auto, max-height 300px, padding-right 0, overflow unset, bg `#fff`; `::before` height `calc(100% + 2px)`, top/left −1px, radius-left 4px | bg `#27292d` | bg base-default; `.focused` → `--origin-color-background-elevated-default` |
| `.focused` | | `::before` bg `#bec1e4`; border `hsla(0,0%,80%,.8)`; shadow `0 -1px 10px rgba(0,0,0,.04), 0 3px 10px rgba(0,0,0,.05), 0 12px 16px rgba(0,0,0,.08)` | border `#48494d`, no shadow (sidebar keeps shadow) | `::before` + border `var(--origin-color-border-base-active)` |
| `.atInboxZero` | | bg `hsla(0,0%,100%,.05)`, border `hsla(0,0%,100%,.2)` | same | bg `color-mix(#000, transparent 80%)`, border `color-mix(#fff, transparent 80%)` |
| `.AIAgent-input` | | 12px / 24px, top 1px, no border/bg, width 100%; sidebar: 12px / 20px, padding `6px 0 4px` | color `hsla(0,0%,100%,.9)` | |
| `.AIAgent-input-editor-scroll` | | max-height 300px; content padding-right 30px | | |
| `.AI-send-button` | | absolute, right 16px, top 12px, 16px, radius 50%; `[fill*=red]` `#aeb1dd`, `[fill*=blue]` `#fff` | `#a0a4d9` / `#2d2f34` | `var(--origin-color-background-brand-default)` / `var(--origin-color-background-base-default)` |
| `.AIAgent-scroll-indicator` | | absolute bottom 60px, 32×32, radius 20px, centered (`left 50%; translateX(-50%)`), bg `#fff`, shadow `0 0 6px rgba(174,177,221,.4), 0 0 6px rgba(174,177,221,.45), 0 0 .5px rgba(174,177,221,.4)`, opacity 0→1 200ms, pointer-events none unless `.visible`; hover shadow `.6` | | |
| `.AISidebar-conversation-history` | | padding-top 8px, height 100%, overflow-y overlay (scrollbar hidden) | | |
| `.AISidebar-conversation-history-item` | | flex space-between, padding `4px 21px 16px 20px`, color `rgba(0,0,0,.55)` | `hsla(0,0%,100%,.55)` | `var(--origin-color-text-base-subdued)` |
| `.AIAgent` (floating variant) | | 12px / 16px, absolute bottom 24px right 24px, z 999 | | |
| `.AIAgent-container` | | flex column, absolute `bottom -2px; right -2px`, 350×240, `max-height 80vh` (`.active` height 400px + `transition … height 300ms`; `.expandable` `min-height min(400px,50vh); height auto`), radius `var(--origin-radius-large)` (legacy 4px), overflow hidden, shadow `0 0 30px rgba(0,0,0,.2)`, `backdrop-filter blur(4px)`, hidden state `opacity 0; transform scale(.9) translateY(10px); pointer-events none`, `.show` opacity 1 scale 1 pointer-events all, `.show.isCreatingEvent` `translateX(calc(-1 * clamp(260px, 423px, 24.47vw + 33 * (1440px - 100vw) / 480)))`, transition `opacity 100ms, transform 100ms ease`; bg `#fff`, color `rgba(0,0,0,.9)` | `#27292d` / `hsla(0,0%,100%,.9)` | base-default |
| `.AIAgent-header .AIAgent-close` | legacy floating header | 24×24, `margin-right 9px`, pointer, opacity .4 → hover .6, background-image inline SVG ✕ (10px, centered, no-repeat); white variant in Carbon (css:41901). CSS-only in this build (no JS reference). | | |
| `.AIAgent-header` | | flex space-between, padding `8px 0`; `.isScrolled` border-bottom `#ededed` | `#48494d` | |
| `.AIAgent-title` | | 12px / 24px / 600, padding-left 16px, gradient text (§3.1) | | |
| `.AIAgent-placeholder-item` | | 12px / 20px, padding `4px 8px`, bg `rgba(168,173,249,.06)`, radius 4px | | |

### 3.4 Thread summary

| Element | Property | Snow | Carbon | Light / Dark |
|---|---|---|---|---|
| `.ThreadSummary` | | 12px / 16px / bold, top 1px, color `rgba(0,0,0,.35)` | `hsla(0,0%,100%,.35)` | `var(--origin-color-text-base-accent)` |
| `.ThreadSummary-header` | | margin `1px 0 2px` (loading `0 0 3px`) | | |
| `.ThreadSummary-button` | | flex center, height 24px, padding `2px 8px`, margin-left −8px, max-width `calc(100% + 16px)`; hover / `.showExpandSummaryTooltip` bg `#f2f4fa`, radius `var(--origin-radius-button-small)` (legacy 2px) | `#464b53` | `var(--origin-color-fill-active-default)` |
| `.ThreadSummary-button label` | | 12px / 20px / 600, ellipsis nowrap, cursor pointer, `rgba(0,0,0,.35)` | `hsla(0,0%,100%,.35)` | `var(--origin-color-text-base-subdued)` |
| `.ThreadSummary-toggle-icon` | | hidden unless hover or expanded; margin-left 4px; stroke `rgba(0,0,0,.3)`; legacy svg height 6px | `hsla(0,0%,100%,.3)` | `var(--origin-color-text-base-subdued)` |
| `.ThreadSummary-clipboard-icon` | | margin-left 4px (legacy top 3px, svg 13px); hidden (`opacity 0`) unless `.ThreadSummary:hover`; icon opacity .3 → hover .5 (legacy); transition 150ms | | fill `var(--origin-color-icon-base-default)` → hover `-hover` |
| `.ThreadSummary-multiline-summary` | | z 2, bg `#fff`; scroll-bar max-height 269px | `#27292d` | base-default |
| `.ThreadSummary-summary` | | padding `1px 0 0 14px`, weight normal, color `rgba(0,0,0,.9)`, selectable; nested `ul ul` margin-left 16px; links `#54acdc`; `.sh-date` nowrap pointer with underline `box-shadow: inset 0 0 #fff, inset 0 .5px rgba(0,0,0,.35)` | `hsla(0,0%,100%,.9)`; underline `inset 0 0 #27292d, inset 0 .5px hsla(0,0%,100%,.35)` | `var(--origin-color-text-base-default)`; links `--origin-color-link-text-primary` |
| `.ThreadSummary-expand-summary-tooltip` | | fixed z 3; `.Tooltip` padding 0; `.Tooltip-inner` width 200px; `.Key` margin-right 4px top 1px; education text 12px / 20px | | |
| `.AiTriage-dot` | | margin `0 4px` | | |

### 3.5 Instant Reply / Auto Draft chips

| Element | Property | Snow | Carbon | Light / Dark |
|---|---|---|---|---|
| `.AutoResponses` | | relative, margin-top 8px, padding `11px 0 8px`, border-top 1px `#ededed`, 14px / 16px | `#5f6165` (marketing `#ededed`) | `var(--origin-color-border-base-default)` |
| `.AutoResponses-loading` | | 12px / 16px, absolute right 0 top 15px, `rgba(0,0,0,.5)` | `hsla(0,0%,100%,.5)` | |
| `.AutoResponses-options` | | flex wrap, gap 8px, margin-left −8px, align center | | |
| `.AutoResponses-chips` | | flex, flex `1 1 auto`, gap 8px, min-width 0 | | |
| `.AutoResponses-short` | | block (flex in `-persistentChevron`), radius 2px, ellipsis, color `rgba(0,0,0,.55)` | `hsla(0,0%,100%,.55)` | `var(--origin-color-text-base-subdued)` |
| `.AutoResponses-short-text` | | 12px / 16px / 600, nowrap, padding `5px 8px 3px`, ellipsis | | |
| hover (not active) | | bg `#f2f4fa`, color `rgba(0,0,0,.9)` | bg `#464b53`, `hsla(0,0%,100%,.9)` | bg `var(--origin-color-background-elevated-default)`, color `-text-base-default` |
| `:focus-visible` | | outline `1px solid #aeb1dd`, radius 2px, shadow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 hsla(0,0%,100%,.5)` | outline `#a0a4d9`, shadow `.5px .5px 0 0 hsla(0,0%,100%,.1) inset, 0 0 .15px 0 rgba(20,21,23,.12), 0 2px 12px 0 rgba(20,21,23,.5), 0 0 6px 0 #2c1c43` | |
| `.AutoResponses-short-active` | | bg `#fff`, color `rgba(0,0,0,.9)`, border `1px solid var(--origin-color-border-focus-default)`, margin −1px, legacy shadow as focus | bg `#363a40`, `hsla(0,0%,100%,.9)`, no border | bg `--origin-color-background-elevated-default` |
| `.AutoResponses-short-caret` | | width 0 → `.…-visible` 20px, height 24px, opacity 0→1, transition `width/opacity/visibility 150ms ease`; svg 10px (legacy); fill `rgba(0,0,0,.3)` hover/open `.5` | `hsla(0,0%,100%,.3)` → `.5` | `--origin-color-icon-base-default` → `-hover` |
| `.AutoResponses-long` | | margin-top 11px, 14px / 24px, color `rgba(0,0,0,.5)`; links `#54acdc`; lists `padding/margin: revert` | `hsla(0,0%,100%,.5)` | links `--origin-color-link-text-primary` |
| `.AutoResponses-short-hover-dropdown-menu` | | radius 4px, shadow `0 0 10px rgba(0,0,0,.1), 0 15px 20px rgba(0,0,0,.04), 0 8px 20px rgba(0,0,0,.1)`, bg `#fff`, color `rgba(0,0,0,.9)` | `#27292d` / `hsla(0,0%,100%,.9)` | base-default / text-base-default |
| `.AutoResponses-short-hover-dropdown` | | min-width 136px, padding `4px 0` | | |
| `.AutoResponses-short-hover-dropdown-item` | | 12px / 16px, padding `8px 12px`, pointer; span flex space-between; svg path `rgba(0,0,0,.3)`; `.highlighted` bg `#f2f4fa`, svg `.5`; `.positive-feedback svg` top −2px | `hsla(0,0%,100%,.3)`; highlighted `#464b53` | highlighted `var(--origin-color-fill-active-default)`, svg `--origin-color-button-tertiary-content-hover`; default svg `--origin-color-icon-base-default` |
| `.AutoResponses-exposedFeedback` | | flex gap 14px, padding-left 8px, nowrap, 12px, color `var(--origin-color-text-base-accent)` | | |
| Dropdown tether | | attachment `top left` → target `bottom right` offset `-4px 30.5px` (connector-sources flag: `bottom left`, `-4px 0px`), pinned to window | | |

### 3.6 AI Home

| Element | Property | Value (Snow / Carbon / Light-Dark) |
|---|---|---|
| `.AIHomepage` | | relative, width 100%, min-height 0 |
| `.AIHomepage-content` | | max-width 700px, margin auto, padding `24px 16px` |
| `.AIHomepage-header` | | 21px / 32px / 600, padding-left 28px, margin-bottom 24px, flex space-between; color `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.9)` / `var(--origin-color-text-base-default)` |
| `.AIHomepage-sections` | | flex column, gap 8px, `isolation: isolate` |
| `.AIHomepage-card` | | flex column, gap 4px, padding `12px 28px`, no border, text-align left, overflow hidden, cursor pointer; `.isFocused` sets `anchor-name: --ai-homepage-focused-task`; `:focus` outline none |
| `.AIHomepage-card-title` | | flex space-between gap 20px; color `rgba(0,0,0,.85)` / `hsla(0,0%,100%,.85)` / text-base-default |
| `.AIHomepage-card-title-text` | | 12px / 16px / 600 |
| `.AIHomepage-card-title-time` | | 12px / 16px / normal |
| `.AIHomepage-focus-highlight` | | absolute, `position-anchor: --ai-homepage-focused-task; inset: anchor(top,0) anchor(right,0) anchor(bottom,100%) anchor(left,0)`, z −1, pointer-events none, transition `256ms cubic-bezier(0.19, 1, 0.22, 1)` (`.reordering` → `transition: none`), bg `hsl(220,45%,97%)` / `#464b53` / `var(--origin-color-background-brand-subdued)`; `.suggested` adds `overflow hidden; border-radius var(--origin-radius-small)` (css:148496–148527) |
| Reorder animation | | `translateY(Δ)` → 0, 150ms `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| `.AIHomepagePersonalizeDialog` | | css:165880 (standard dialog) |

### 3.7 Knowledge Base

| Element | Value |
|---|---|
| `.KnowledgeBaseListItem` | height 36px, padding `10px 1rem 10px 3.5rem` (left 44px when `.Left-Pane-visible` or ≤1152px), pointer, `will-change: transform` |
| `.KnowledgeBaseListItem-first-row` | flex, height `calc(36px - 20px)` |
| `.KnowledgeBaseListItem-transition-out` / `-in` | `transform translateX(-100%)` `.2s cubic-bezier(.525,.0825,.215,1.18)` + visibility `0s .4s` / `.4s` same curve |
| `.KnowledgeBaseListItem-from` | flex `1 1 22.5%`, max-width 22.5%, padding-right 2rem; label/summary nowrap ellipsis |
| `.KnowledgeBaseEmptyState` | block, height 65px, padding `8px 2rem 8px 3.5rem`, color `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.55)` / `var(--origin-color-text-base-subdued)` |
| `.ThreadListKnowledgeBaseSeparator` | flex, height 56px, padding `30px 1rem 10px 3.5rem`; `.isFirst` height 36px padding-top 10px; action container 14px color `#54acdc` / `var(--origin-color-link-text-primary)` |
| `.KnowledgeBaseDialog .Dialog-input` | 12px / 20px, color text-base-default; focus border-bottom `var(--origin-color-border-base-active)` (legacy `#aeb1dd`) |
| `.KnowledgeBasePane-header` | 16px, padding-bottom 24px |
| `.KnowledgeBase-list-wrapper[.hideIcon][.tall]` | per-section wrapper (page.js:358713): relative, `min-height 65px`; contains `.FileDropZone` (opacity .9, z 1, radius 4px; `::after` copy color `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.55)` / text-base-subdued); `.tall` (> ⌊600/36⌋ = 16 rows) moves the drop art to `background-position-y 270px` / `::after top 282px`; `.hideIcon` (≤ 2 rows) removes the icon |
| `.ThreadListKnowledgeBase-Actions` | flex, column-gap 8px, padding-left 3.5rem (44px when `.Left-Pane-visible` or ≤1152px), margin-bottom 12px; `button` padding `12px 12px 8px`, flex column row-gap 12px, radius 4px, border 1px `rgba(0,0,0,.09)` / `hsla(0,0%,100%,.085)` / `--origin-color-border-base-subdued`; `.KnowledgeBase-action` label 12px / 12px / 600 top 3px |
| `.ThreadListKnowledgeBaseSeparator-ActionButtonDisabled` | color `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.35)` (team section for non-team users) |
| `.ThreadListKnowledgeBaseSeparator-Metadata-Text[.not-interactable]` / `-SortedArrow[.flipped]` | sortable column label + 12px arrow icon (flipped = ascending) |
| `.KnowledgeBaseListItem-snippet` | margin-left 1rem, ellipsis, `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)` (legacy snippet column; current rows use `-summary-snippet`) |
| `.KnowledgeBaseListItem-hover-tooltip` | `white-space: break-spaces`; first `.Key` margin-left 0 |
| `.KnowledgeBaseListItem-spinner-icon` | svg fill/stroke `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.8)` / text-base-default |
| `.KnowledgeBasePane-variable` | margin-top 8px, selectable text (`user-select: text; cursor: text`), color `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.95)` / text-base-default |
| `.KnowledgeBasePane-key-separator` | top −1px, margin-left 4px, `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.55)` / text-base-subdued (the "or" between keycodes) |

### 3.8 MCP auth layout (always `Theme-light`)

| Element | Value |
|---|---|
| `.McpAuthLayout` | flex, 100%×100%, bg `var(--origin-color-background-base-subdued)`; links `var(--origin-color-link-text-primary)` |
| `.McpAuthLayout-panel` | flex 1, grid rows `1fr auto 1fr`, overflow auto, padding 32px |
| `.McpAuthLayout-content` | grid-row 2, centered column, gap 48px, width 456px, text-align center |
| `.McpAuthLayout-header` / `-info` | column gap 24px / 12px |
| `.McpAuthLayout-heading` | 28px / 35px / 600, color `#221d2a`, `text-wrap: pretty` |
| `.McpAuthLayout-subtext` | 16px / 24px, `var(--origin-color-text-base-subdued)`, max-width 420px |
| `.McpAuthLayout-actions` | column gap 12px, width 384px |
| `.McpAuthLayout-button` | 16px / 24px / 600, flex center, column-gap `calc(var(--origin-space-gap-small) + var(--origin-space-gap-medium))`, height 44px, padding `3px var(--origin-space-x-large)`, border `1px solid var(--origin-color-button-secondary-border-default)`, radius `var(--origin-radius-button-large)`, bg base-default, color `var(--origin-color-button-secondary-content-default)`; hover `--origin-color-button-secondary-fill-hover`, active `-fill-active` |
| `.McpAuthLayout-button-icon` | 20×20 |
| `.McpAuthLayout-footer` | 14px / 20px, subdued, max-width 384px |
| `.McpAuthLayout-notice` | grid-row 3, align-self end, centered |
| `.McpAuthLayout-spinner` | 60×60, border `4px solid var(--origin-color-text-base-subdued)`, right transparent, radius 50%, `mcp-auth-spin 1000ms infinite linear` |
| `.McpAuthLayout-aside` / quote / trusted logos | css:16709–16960 (aside column with glass card; logos carousel track duplicated twice for infinite scroll) |

### 3.9 Setup / education / misc

| Element | Value |
|---|---|
| `.AI-setup-status` | `display:none` → `.show` block; `.completed` absolute bottom 60px right −4px (education variant left −4px, max-width none); container radius 18px, gap 8px; completed container radius 4px, max-width 280px, padding 0 |
| `.AI-setup-status-progress` | 28×28, margin −4px, `rotate-clockwise 1200ms infinite linear` |
| `.AI-ready-content` | padding `16px 36px`; h1 12px / 15px / 600 margin-bottom 12px |
| `.AI-education-content-header` | 14px / 16px / 600, padding `16px 16px 8px`, shadow `0 8px 64px rgba(0,0,0,.1)`, gradient text (legacy), Carbon border-bottom `hsla(0,0%,100%,.13)` |
| `.AIPromptText` | flex gap 4px align-end; `-title` 12px / 16px / 400 gradient text; `-sparkle` align-self center |
| `.AutoDraftSourcesReport-meta` | grid `max-content 1fr`, column-gap 12px, row-gap 4px, margin-bottom 16px; label 12px / 16px subdued; value `12px/16px monospace` |
| `.AutoDraftSourcesReport-chip` | margin-top 16px, padding-top 11px, border-top 1px `rgba(0,0,0,.1)` / `var(--origin-color-border-base-subdued)`; title 14px / 20px bold; attrs `11px/16px monospace` subdued |
| `.AutoDraftSourcesReport-source-type` | inline-block, padding `0 4px`, radius 3px, `11px/16px monospace`, bg `rgba(0,0,0,.05)` / `var(--origin-color-background-base-subdued)` |
| `.TextFormatter-button-ask-ai` | 26×26 flex center, radius 3px, color `#fff` (Carbon `#000`) |
| `.Dialog-AI-Activate` | `max-width 848px; min-width 648px; width 100%; padding 50px 50px 32px`, shadow `0 19px 45px rgba(0,0,0,.3), 0 15px 25px rgba(0,0,0,.1)`, bg `#1a1a1a url(…/background-blobs.255ecc41697dd84561a0.png) no-repeat` size 250% position `40% 68%`, radius `var(--origin-radius-large)` (legacy 4px), color `hsla(0,0%,100%,.9)` (always dark) |
| `.Dialog-AI-Activate-close` | absolute top/right 24px, 24×24, padding 6px, bg none |
| `.Dialog-AI-Activate-header` | flex gap 8px baseline, 21px |
| `.Dialog-AI-Activate-feature-group` | grid `repeat(2, minmax(auto, 356px))`, space-between, row-gap 20px, margin `0 -12px 28px` |
| `.Dialog-AI-Activate-feature` | padding 12px, fit-content; `h2` flex gap 8px baseline white .9; `p` white .9; `.Dialog-AI-Activate-tag` top −2px |
| `.Dialog-AI-Activate-actions` / `-button` / `-disclaimer` | flex gap 16px margin-bottom 40px / flex gap 4px center, padding `6px 22px 3px`, 14px / color `hsla(0,0%,100%,.55)` (origin `--origin-color-text-base-subdued`) |
| `.Dialog-AI-Upgrade` | `max-width 848px; width 100%; padding 50px 50px 32px`; legacy shadow as Activate |
| `.Dialog-AI-Upgrade-scrim` | absolute inset 0, pointer-events none, `radial-gradient(500px 500px at 1000px -20px, rgba(250,157,169,.15), transparent) , radial-gradient(300px 300px at 0 0, rgba(39,179,255,.2), transparent)` (origin: `color-mix(var(--origin-red-90), transparent 85%)` / `color-mix(var(--origin-blue-30), transparent 80%)`) |
| `.Dialog-AI-Upgrade-wrapper` / `-content-row` / `-content` | flex column space-between / flex / `max-width 369px; margin-top 52px` |
| `.Dialog-AI-Upgrade-header` / `-close` | flex gap 8px baseline 21px / as Activate close |
| `.Dialog-AI-Upgrade-image` | width 402px, hidden ≤750px |
| `.Dialog-AI-Upgrade-actions` / `-button` / `-disclaimer` | margin-top 16px flex gap 16px / flex gap 4px baseline, padding `6px 22px 4px`, 14px / 16px / 600 / margin-top 48px, `hsla(0,0%,100%,.55)` |
| `.Dialog-AI-Job` | width 560px, padding `24px 48px 24px 28px`, header 16px |
| `.Dialog-AI-Opt-In` | width 340px, padding `12px 24px 12px 16px`, header 14px (CSS-only) |
| `.FeedbackDialogCheckbox` | flex `row-reverse`, align start, justify flex-end, gap 8px, margin-top 8px, color `rgba(0,0,0,.85)` / origin text-base-default; `-label` 12px / 20px top 3px pointer; `-container` flex 0 0 auto, width 14px (`.Checkbox` top 1px, hidden native input clipped) |
| `.Dialog-Feedback .FeedbackDialog-checkbox-item` / `-label` | css:164110–164160 (row + 12px label) |
| `.AIPromptInput-container[.AIPromptInput-container--gradient][.disabled]` | Auto Draft settings "AI Prompt" editor (page.js:329656): relative, radius 4px, border 1px transparent, padding `3px 0 31px`, cursor text; `--gradient` → `linear-gradient(white,white) padding-box, linear-gradient(96.47deg, rgba(255,178,122,.9) -30.56%, #e1a3f0 20.54%, #1cafff 113.47%) border-box` (Carbon fill `rgb(245,245,245)`, origin `--origin-color-background-base-default`); `.disabled` border `rgba(0,0,0,.09)`; textarea placeholder `rgba(0,0,0,.4)` / origin text-base-accent |
| `.AIPromptInput-textarea` / `-letter-counter` | (`.Auto-draft-settings` scope) `max-height 220px; min-height 61px` / float right, margin-top 8px, top 3px — counter appears past 950 of 1000 chars as "{n}/1000" |
| `.AIPromptPreview-container` / `.AIPromptPreview` | margin-top 4px, radius 4px, border `1px solid rgba(0,0,0,.09)`, padding `3px 0 6px`, bg `#f6f6f6` / `#e9e9e9` / `--origin-color-background-base-subdued`; read-only textarea 12px, placeholder "Add more context to generate a preview." |
| `.AIPrompt-submit-button` / `.AIPrompt-submit-icon` | legacy submit (`flex 0 0 auto` / 18×18) — CSS-only, superseded by `.Up-arrow-icon` |
| `.AIPrompt-border-wrapper .AIPrompt-error` | 14px / 24px / normal, top 1px, `rgba(0,0,0,.9)` — CSS-only (errors now render in `.AIPrompt-status-message`) |

### 3.10 Inline Semantic Search result (css:149248–150250)

| Element | Value |
|---|---|
| `.SemanticSearch-result` | flex column, overflow-x hidden, padding `15px 0 40px`, margin-top 1px, `height calc(100vh - 16px)` |
| `.SemanticSearch-result-content` | flex 1, 14px / 16px / normal, top 1px, overflow-y auto, `scroll-behavior smooth`, color `rgba(0,0,0,.9)` |
| `.SemanticSearch-result-question` | 16px / 20px / normal, top 2px, margin-bottom 30px, padding `0 3.5rem`, selectable, color `rgba(0,0,0,.7)` / `hsla(0,0%,100%,.7)` / `var(--origin-color-text-base-default)` |
| `.SemanticSearch-result-answer` | margin-bottom 32px, selectable, cursor auto |
| `.SemanticSearch-result-answer-content` | relative, padding `0 20px`, margin `0 3.5rem`, max-width 680px, 14px; gradient border per §3.1 |
| `.SemanticSearch-result-answer-actions-wrapper` / `-actions` | margin-top 12px, height 20px / grid `auto auto`, gap 8px, align center, transition `grid-template-rows 50ms ease-out, opacity 300ms 50ms` |
| `.SemanticSearch-result-answer-copy-button` | icon fill `rgba(0,0,0,.35)` → hover `.5` (Carbon white .35/.5; origin `--origin-color-text-base-accent`) |
| `.SemanticSearch-answer-feedback` | `translateY(-2.5px)`, gap 8px, `.Feedback-icon` 12×12 |
| `.SemanticSearch-answer-sources-actions` | grid rows `1fr`, padding `0 3.5rem`, opacity 1; `.hide` → `0fr`, margin 0, opacity 0; `-actions-wrapper` flex row center |
| `.SemanticSearch-answer-sources-container` | grid rows `0fr` → expanded `1fr`, transition 200ms ease-out, margin-top 4px (0 when a `-header` is present), no select; `-container-content` overflow hidden |
| `.SemanticSearch-answer-sources-header` | 12px, padding `0 2rem 0 3.5rem` |
| `.SemanticSearch-answer-sources-row` | flex, padding `0 2rem 0 3.5rem`, width 100%, top 3px, height 36px, gap 16px, pointer, color `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.9)` / text-base-default; `>span` 12px; hover/`.highlighted`/`.active` recolor the citation bubble (css:150211); `:focus-visible` radius 3px outline `var(--origin-color-border-base-active) solid 2px` (legacy `#aeb1dd`) |
| `.SemanticSearch-sources-row-citation.bubble` | same 14px bubble as `.AIAgent-sources-row-citation` (css:150084–150130) |
| `.SemanticSearch-result-suggestion-container` | flex column, gap 12px, wrap, margin `-9px 3.5rem 96px` |
| `.SemanticSearch-result-suggestion` | 12px / 16px, top 1px, radius 3px, padding `8px 10px 6px`, fit-content, `opacity 0; animation fadeIn 400ms ease-out forwards`, color `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.55)` / text-base-subdued; `:focus-visible` as sources row |
| `.SemanticSearch-result-footer` | relative, height 40px, flex align-start, padding `8px 40px 8px 20px`, border 1px `#ccc` / `#45494e` / `--origin-color-border-base-subdued`, radius 4px, margin `12px 3.5rem 0`, Carbon bg `#2d2f34`; `:has(input:focus)::before` 3px × 100% left bar `#aeb1dd` |
| `.SemanticSearch-result-input` | 14px / 24px, top 1px, flex 1, no border/bg (Carbon color white .9) |
| `.SemanticSearchCreateEvent` | flex column, relative, selectable, margin `0 3.5rem`, width 473px; `::before` 2px vertical accent bar |

### 3.11 AI triage summary

| Element | Value |
|---|---|
| `.MessageBar .QuickTips-ai-triage` | color `rgba(0,0,0,.55)`; `.QuickTips-ai-triage-text:not(.isOutlined *)` `rgba(0,0,0,.8)`; `.isOutlined .Key` transparent bg, padding `0 4px 4px`, color `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.3)` / text-base-accent, border 1px `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.3)` / border-base-subdued |
| `.Key.Key-ai-triage-summary` | shares the blue keycap style (`.KeyCode.blue .Key`, `.Key-smart-link`): bg `#abb7c5`, color `#fff`, relative top 3px, transition `background-color .3s, color .3s` (css:15412–15560) |
| `.AiTriage-dot` | margin `0 4px` |

---

## 4. Behavior & interactions

### 4.1 Write with AI

**4.1.1 Entry points & gating**

| Trigger | Condition | Action |
|---|---|---|
| `mod+j` in compose (command `WRITE_WITH_AI`, title "Write with AI", aliases `["Superhuman AI"]`) | `_shouldShowWriteWithAICommand()` | if `account.canUseAICompose()` → `OpenAIPromptAction(draftId)`; else `ConfirmAIEnabled` |
| Compose toolbar sparkle icon (`ComposeForm-icon-ai`) | always rendered (disabled when offline) | same; tooltip `Write with AI ⌘ J`, offline tooltip "Superhuman AI is not available while offline" |
| Selection toolbar "Edit" / "Improve Writing" | `canActivateAIFeatures()` and not `disableAIPrompt` | "Improve Writing" → opens prompt and immediately runs `improve writing` on the selection; "Edit" → opens prompt in instruct mode for the selection (`source: "text_formatter_button"`) |
| `mod+j` while prompt open in `initial-state` | | if instruct (`cJ` null) → switch to drafting (write mode); if drafting and body non-empty → back to instruct; no-op if body empty in drafting |
| Setup-complete modal "Try it!" | | `OpenAIPromptAction` |

Mode semantics: **write/drafting** (`AIPrompt-write-mode`, `--ai-gradient`) = compose from instructions into the empty/whole body; **instruct** (`AIPrompt-instruct-mode`, `--ai-instruct-gradient`) = edit existing text (selection or whole draft). Default when the draft has authored body text is instruct; when body is empty, drafting.

**4.1.2 State machine** (`lD`)

| State | Entered when | UI |
|---|---|---|
| `initial-state` | prompt opened / after accept / after undo | editor input visible, horizontal menu shows applicable buttons, example card shown in drafting mode until closed (`write_a_draft_example`) or first result |
| `loading` | submit / transform clicked | editor replaced by `AIAgentThinkingText` (or kept with placeholder "Writing…" once body streaming), submit arrow hidden, `AI-stop-button` visible; horizontal menu hidden; 30s stall timer logs `log.ai_compose_stalled`; prompt `tabIndex -1`, editor disabled |
| `ready-to-accept` | stream finished (`data: END`) or stopped | preview content inserted in the draft body (streamed directly into editor); menu shows `Done` (accept) + `Retry` + transforms; feedback thumbs + "Sources" link when retrievals exist |
| `error` | SSE error / fetch error | status row with message; menu shows `Retry` (+ `Accept` if body non-empty, + transforms when selection or body) |

Preview history reducer (`previewContentReducer`): `previewContentHistory[]` of `{content, feedbackSent, stopped}` + `previewContentIndex`; actions `set_index`, `clear_content`, `set_feedback_sent`, `set_stopped`, `set_current_replacement_history` (truncates forward history then pushes), `set_current_content`, `set_history`. Undo (`ui.ai_compose_undo`) restores the editor via Squire undo.

**4.1.3 Placeholder / status copy**

| Situation | Editor placeholder |
|---|---|
| instruct, idle | "Describe how to edit the text" |
| drafting, idle | "Write, find, schedule, or ask anything" |
| loading, handoff in progress | "Thinking harder" |
| loading, known tool `ct.name` | tool status (table below) |
| loading, legacy process `select` / `search` / `answer` / other | "Selecting" / "Searching" / "Writing…" / "Writing" |
| loading, no tool, agentic account | "Thinking" |
| loading, no tool, non-agentic | "Writing…" |
| error | the error string (`lW`); if `lW === Tu` → "OpenAI is not responding." else "Superhuman AI is not responding." |

Tool → status (`Wi`): `search_emails` "Searching emails" (uses rotating phrases `Tm` with 3 initial dots), `find_availability` "Finding availability", `web_search` "Searching web", `search_calendar` "Searching calendar", `search_contacts` "Searching contacts", `handoff` "Thinking harder", `get_tone_and_voice` "Matching your voice and tone", `knowledge_base_search` "Checking Knowledge Base", `get_date_info` / `check_dates` "Thinking". Unknown tool → "Thinking" (+ bug report).

`AIAgentThinkingText` animation: text + `"."×(tick % 4)`; tick every 600ms; every 8 ticks pick a new random phrase (never the same twice). Default phrases `Tt`: "Thinking", "Working on it", "Connecting the dots", "One moment", "Brewing", "Cooking", "Looking into it", "Pulling the thread", "Cracking the nut", "Please hold", "Just a moment", "Following the breadcrumbs", "Crossing the t's", "Dotting the i's", "Attending to details", "Channeling my inner Einstein", "Untangling the yarn", "Piecing together the puzzle", "Putting it together", "Getting more information", "Digging deeper", "Following the rabbit hole", "Stirring the pot", "Weaving this together", "Getting more details". Search phrases `Tm`: "Scanning your inbox", "Peeking under the inbox cushions", "Asking the mail elves nicely", "Whispering to the servers", "Following the digital breadcrumbs", "Checking the interdimensional outbox", "Rummaging through the data attic", "Dusting off the old threads", "Consulting the carrier pigeons".

Status row (`getStatusMessage`): shows "Stopped as requested." when the current preview was stopped and no error; otherwise the error text when there is an error or when offline; hidden otherwise. Offline adds `.AIPrompt-offline` and disables input.

**4.1.4 Horizontal command menu**

Keys → labels (`TD`): `accept` "Accept" (rendered "Done" when `streamCompleted` or edit-mode status present), `retry` "Retry", `improve writing` "Improve writing", `fix spelling and grammar` "Fix spelling and grammar", `shorten` "Shorten", `lengthen` "Lengthen", `simplify` "Simplify", `rewrite in my voice` "Rewrite in my voice" (only when `userSettings.ai.styleGuide` exists).

Composition rules (`s9`): offline → none. Edit-mode status (`s6`) → `[accept]` only. Error online → `[retry, accept? (if body non-empty), …transforms(without fix-spelling filter, with voice if styleGuide)]` when selection or body exists. Normal (not drafting): `[accept, retry]` if preview exists, then transforms if selection/preview/body exists — `fix spelling and grammar` is dropped when a preview exists. Typed input filters buttons by case-insensitive substring of label (drafting requires ≥2 chars before filtering; retry/accept always kept in error). Default highlight: `improve writing` when no preview, else index 0.

Keyboard (window-level capture while the prompt editor has focus): `Tab` / `Shift+Tab` cycle (sets input method "keyboard"), `ArrowLeft/Right` cycle only when input empty, `Enter` activates highlighted. Mouse hover highlights (hover intent); mouse movement switches input method back to mouse; leaving `.AIPrompt` re-arms keyboard mode. Highlighted button is scrolled into view with 16px margin (`scrollBy smooth`). `onActiveButtonChange` publishes `wwai-button-{key}` as `aria-activedescendant` of the editor. `Shift+Enter` inserts a newline (example footer copy).

Transform click (`uJ`): accept → `uY("done_button")`; retry → `uX()`; others → `ui.ai_compose_transform` metric with `ui_selection` ∈ `retry|improve_writing|fix_spelling_grammar|shorten|lengthen|simplify|rewrite in my voice`, `has_selection`, `selected_text_length`, then run `uH(action, content, false)` using stopped content if last run was stopped. If an initial action (`sJ`, e.g. "improve writing" from the formatter) is supplied it auto-runs once in `initial-state` when online.

**4.1.5 Submission & streaming**

- Before calling the backend in drafting mode the client detects the prompt language (`uk`, page.js:307511): `translate.detectLanguage({content})` → `{language_code}` → primary subtag → English name via `ISO6391.getName`; fallback `navigator.language` → name; final fallback "English" (`To`); detection is skipped (navigator fallback) when the prompt text is empty, and failures are reported to Bugsnag ("Unable to detect language: …"). The name is **not** a backend field: it is passed as `taskLanguage` into the local prompt builder `{draft, instruction, startingText, draftBody, taskLanguage}` (page.js:307766) whose output becomes the `instructions` string sent to `ai.composeAgentic` / `ai.composeEdit`.
- Endpoint choice: agentic accounts (`canUseAIAgent()`) use `ai.composeAgentic` for write mode; edit/transform actions use `ai.composeEdit`; legacy accounts use `ai.compose`. Fetch errors are logged with `reportComposeFetchError(label ∈ {"AI Compose Agentic","AI Compose Edit"})`.
- Agentic SSE stream (`_streamAgenticResponse`): read with 6s heartbeat timeout (→ `SSEStreamError 504 heartbeat-timeout "Connection lost. Please try again."`); split on `\n`; ignore `event:` lines; `data: END` terminates; `data: {json}` parsed → yielded; `{error…}` payloads throw; parse failures are reported ("Failed to parse agentic stream data") and skipped. Error handler: `499 request-canceled` is silent; `agent-timeout`/`request-timeout` → "Request timed out. Please try again."; else message or "Something went wrong. Please try again."
- Stream payload conventions observed: body text is delimited by marker `"\x02BODY_START\x03"` (`Tf`); draft cards are XML-ish `<create-draft><action>…</action><to>…</to><cc>…</cc><bcc>…</bcc><subject>…</subject><body>…</body></create-draft>`; `NOSIGNOFF` sentinel suppresses sign-off; events may carry `tool`, `process`, `retrievals`, `thinking`. Recipient instructions mentioning an existing recipient (email, local-part, or name, ≥3 chars, word-bounded) are normalized and recipients in the card are replaced client-side (`replaceDraftCardRecipients`); verbs list `["add","remove","delete","clear","drop","include","copy","move","replace","change","update"]` detect recipient-edit intent.
- Metrics milestones: `time_to_first_sse_ms`, `time_to_first_tool_call_ms`, `time_to_first_content_ms`, `time_to_first_body_ms`, `time_to_last_sse_ms`; cancellation reasons; `draft_swaps_during_request`.
- Stop: `AI-stop-button` aborts the request, marks preview `stopped`, moves to `ready-to-accept`, status "Stopped as requested."
- Session: each WWAI run belongs to a local agent session (see §5.4) created via `loadOrStartWWAISession` (title "New Chat"); user/agent events appended with `createUserHistoryEvent` / `createAgentHistoryEvent`. A sidebar hand-off (`HydrateSidebarFromWWAIAction`) can open the Ask AI sidebar with this history.
- Feedback thumbs → `useWWAIFeedback` (page.js:305976): fills `aiComposeFeedbackDialogData {draftId, threadId, replyTo, response (markdown|text), userPrompt, promptType, composeType, toEmails, ccEmails, uneditedDraft, selectedText, toolsUsed[], eventId, aiPromptSessionId, feedbackType?: "positive", onAccept}` and opens dialog `AI_COMPOSE_FEEDBACK` (`Dialog-Feedback`, §2.8). Positive feedback hides the checkbox list; negative shows "What issues did you notice?" with `eeg` (page.js:367424): "The response failed to look for information it needed in my inbox" · "The response looked for, but found the wrong information in my inbox" · "The response failed to look for information it needed on the web" · "The response looked for, but found the wrong information on the web" · "The response looked for, but found the wrong information" · "The response was too long" · "The response was too short" · "The response included undesired information" · "The response did not make sense" · "The response was the same as my prompt" · "The response was in the wrong language" · "The response was too formal" · "The response was too informal" · "Wrong greeting" · "Wrong signoff" · "Didn't follow my Personalization settings" (+ at index 8 when `isKnowledgeBaseEnabled()`: "The draft didn't use the relevant Knowledge Base", "The draft used the right Knowledge Base but gave an incorrect answer"). Submit measures `ui.ai_compose_feedback {thread_id, draft_id, reply_to, to_emails, cc_emails, response, user_prompt, prompt_type, compose_type, original_draft, selected_text, tools_used, event_id, ai_prompt_session_id, …}` (content fields blanked unless the share checkbox is on), marks the preview entry `feedbackSent` and shows "Feedback sent!". Tooltip "Share feedback on AI response".
- Too-long guard: "This draft is too long to rewrite."
- One-time tooltip after upgrade: `DismissableTooltip` title "Write with AI got an upgrade!" with two paragraphs (§6); persisted via `hasShownAIComposeTooltip`.

### 4.2 Ask AI sidebar

**4.2.1 Opening / closing**

| Key / command | Regions | Effect |
|---|---|---|
| `?`, `mod+shift+?`, `mod+?`, `mod+shift+/` (command `ASK_AI` "Ask AI"; aliases "AI Search", "Semantic Search", "How do I…?", "How can I…?", "How to…", "Learn More"; group alias "Help") | thread list header/list, AI homepage, thread pane, calendar invite, auto responses, see-your-week | `handleSidebarOpen` |
| `mod+shift+?`, `mod+shift+/` only | compose form, pop-out compose, recipient list, link input, AI prompt, search bar | same |
| `mod+shift+j` (command `NEW_AI_CONVERSATION` "New Ask AI Conversation") | all of the above + sidebar | `handleSidebarOpen({openNewConversation:true})` → page `empty` |
| `esc` | sidebar focused & left pane visible | `handleSidebarClose` |
| `?`, `mod+shift+?`, `mod+?`, `mod+shift+/` | sidebar | closes when (chat page and input empty) or (empty page and input empty) or history page |
| header close icon | | `ToggleLeftPaneAction`; tooltip "Close esc" when focused else "Close" |

`handleSidebarOpen` gating in order: CMEK key revoked → dialog `AI_CMEK_REVOKED`; feature `ai.ask_ai` unavailable → dialog `AI_UPGRADE` (+ metric `ui.upgrade_modal_show type ask_ai`); new-onboarding flag and not yet `canUseAIAgent()` → toggle setup-progress nudge or `ConfirmAIEnabled("ai/askAIEnabled")`; left pane already visible → offline closes it, else `openNewConversation` resets to `empty`; otherwise `ToggleLeftPaneAction`, reset page to `empty` if the URL context changed since `lastUsedUIContext`, set `leftPane.activePanel = "askAI"` (pinned-folder-nav flag), focus region `SIDEBAR_AI_AGENT` when online. Opening also throttles a warm-up `semanticSearchUserWarmUp` (1h).

**4.2.2 Pages** (`sidebarAIAgent.uiState.page`): `empty` → `chat` (on first submit; `StartAIAgentSessionAction` creates the session and sets `sessionId`) → `history` (header icon; returns to `empty` when list becomes empty). Header new-chat icon resets to `empty` and clears `context`, `createDraftData`, `sessionId`, `isExistingSession`. `pendingInput` (string HTML or `{query}`) pre-fills or auto-submits the input when the sidebar opens (used by hand-offs).

**4.2.3 Empty state**: three suggestion chips from `getAIPlaceholders(viewState, account)` (page.js:132717; lists at 132640–132702, strings in §6). Mapping is deterministic: if See Your Week is open (`seeYourWeek.activeDate`) → calendar list `lA`; else `base` = thread-list view ? (`ai/semanticSearchBackfill/status !== "completed"` ? indexing list `lg` : indexed list `lf`) : thread view list `l_`. Only for members younger than 7 days (`billing/memberSince`, `shouldShowProductHelpPrompts`) are chips randomised: 2 random items from the help list `lm` (7 "How do I…" questions) + 1 random non-duplicate item from `base` (`getRandomPlaceholders`). Everyone else sees the 3 items of `base` in list order. Clicking submits `input` (and `expandedInput` as the query).

**4.2.4 Submit** (`sZ`): ignored while streaming/loading for the session. Appends a `question` context item `{id:questionId, type:"question", messages:[{content, renderedContent}], streaming:false}` and an `answer` placeholder `{id:answerId, type:"answer", messages:[{content:"", renderedContent:"", retrievals:[], feedbackSent:false, finished:false}], replyTo:questionId, streaming:true}`; persists the user event locally; if a thread is open (and not Knowledge Base view) attaches `currentThreadId` + `currentThreadMessages` and records `sourceThreadId` in session metadata; then calls `backend.semanticSearch` (SSE to `ai.askAIProxy`). Replayed duplicate questions (hand-off) are skipped.

**4.2.5 Streaming answer rendering**: while loading with nothing rendered → `AIAgentThinkingText`; `thinkingContent` (displayThoughts skill) renders inside `AIAgentThinkingToggle` — while streaming shows clickable thinking text, after completion "Done thinking"; click toggles the thoughts block (scrolls into view, metric `thinking_toggle`). Answer markdown → sanitized HTML (`marked` with custom renderer; mailto links intercepted; `<a>` allowed schemes http/https/mailto/tel/callto/sms/cid/xmpp/blob). Citations `[n]` become `.AIAgent-citation.bubble` with `data-citation`, `data-answer-index`, `data-message-index`; adjacent citations are grouped into `.AIAgent-citation-group`; clicking highlights the matching source row (`highlighted`/`active`) and expands sources. Sources block is hidden (`.hide`) until `finished && !stopped`. Copy button copies the answer (tooltip "Copy"). Feedback thumbs (tooltip "Share feedback with Superhuman") open dialog `AI_AGENT_FEEDBACK` (`AIAgentFeedbackDialog`, page.js:367207): negative shows checkboxes "Didn't find the right email(s) to answer the question" · "Found the right email(s) but didn't correctly answer the question" · "Needed to find more emails to answer the question" · "Neither found the right email(s) or answered the question correctly" · "Didn't follow my Personalization settings" · "Other" (+ at index 1 when KB enabled: "Didn't use the relevant Knowledge Base", "Used the right Knowledge Base but gave an incorrect answer"), plus free-text "right answer" / "right email" suggestions ("Which email or Knowledge Base should the answer have referenced?") and comments; submit measures `ui.ask_ai {ui_action: click, ui_selection: feedback, ui_surface: left_sidebar, stage_name: feedback_submit, feedback, reasons, right_answer, right_email, comments, permission, agent_session_id, question_id, question_text, answer_text, retrievals (ids+score only without permission), personalization_settings}`, marks `messages[i].feedbackSent` and runs `UpdateAgentSessionThreadMetadata({feedbackSentForMessage})`. "Sources" toggles `AIAgentSourcesList` (rows: email icon + sender name + subject/first 50 chars/"Empty email"; `calendar` and `knowledgeBase`/`web` row variants exist in the SemanticSearch variant). `isLoadingSources` shows "Loading sources" thinking text. Footer chin "Ask AI is indexing, answers may be incomplete." appears while `userSettings.ai.semanticSearchBackfill.status === "in-progress"` and input focused. Scroll indicator appears when not at bottom; click scrolls to bottom.

Process states (`sidebarAIAgentActiveSessionState.processState`): `select` → `search` → `answer`. Stop button (`handleStop`) aborts and appends `<p class="AIAgent-error-message"><em>Stopped as requested.</em></p>`-style trailer with `stopPhase`.

Errors: heartbeat/connect timeout → "Something went wrong. Please try again."; backend JSON `message` if present; otherwise "Ask AI is not responding. Please try again later." Rendered as `AIAgent-error-message`.

**4.2.6 Cards**: Draft card button state machine (`DraftActionButtons`): `sent` ("Sent", disabled) if the card's draft was sent; `current` ("Current Draft", disabled) when the created draft is focused/open in the current thread and unedited; `replace` ("Replace Draft") when another/edited draft exists in the open thread; `goToDraft` ("Go To Draft") when the draft exists elsewhere; `insert` ("Insert Draft") for replies without a draft; `create` ("Create Draft") for new messages. Secondary "Send" appears only for `insert`/`create`. From-alias picker appears when >1 alias. Collapsed body shows "Show more"/"Show less". Feedback opens dialog `AI_AGENT_CREATE_DRAFT_FEEDBACK` (`AIAgentDraftFeedbackDialog`, page.js:367048) with checkboxes "The draft was too long" · "The draft was too short" · "The draft included undesired information" · "The draft did not make sense" · "The draft was the same as my prompt" · "The draft was in the wrong language" · "The draft was too formal" · "The draft was too informal" · "Wrong greeting" · "Wrong signoff" · "Didn't follow my Personalization settings" · "Other" (+ at index 3 when KB enabled: the two "The draft … Knowledge Base" options); submit measures `ui.feedback {feedback, ui_element_variant: draft_card, ui_entry_point: ask_ai_draft_card|semantic_search_draft_card, ui_element_variant_subtype: …_reply|…_compose, draft (if permitted), feature_session_id, card_id, question_id, reasons, comments, permission}`. Event card: "Edit" (secondary) + "Save" → "Saved" (feedback dialog `AI_AGENT_CREATE_CALENDAR_EVENT_FEEDBACK`).

**4.2.7 History**: `sessionHistoryList` sorted by `updatedAt` desc, segmented by month separators; item title = `title` or `"{date} Chat"`; click → `LoadAgentSessionAction(id, {shouldOpenSidebar:true})` (metric `session_status: "resumed"`); trash → `DiscardAgentSessionAction` (writes `discardedAt`). Current semantic-search session is excluded.

**4.2.8 Search bar**: typing in search shows the `SearchHistory-item-ai` row ("Ask AI" pill + "Skip the search. Just ask AI."); selecting routes the query to Ask AI. `ai.semanticSearchProxy.suggestions` returns follow-up suggestions rendered as `SemanticSearch-result-suggestion` chips.

**4.2.9 Command palette hand-off** (`RUN_IN_ASK_AI`, page.js:350106): when flag `ASK_AI_FROM_CMD_K` is on, the semantic-search pane is not showing, `account.canUseAISemanticSearch()`, online, the typed query is non-empty and fewer than 5 commands matched with score ≥ .98, the palette appends a trailing suggestion titled `Ask AI "{query truncated to 48 chars…}"` (sparkle icon). Running it in the thread-pane view opens the sidebar as a new conversation (`handleSidebarOpen({openNewConversation:true})`) and, for agentic accounts, sets `sidebarAIAgent.pendingInput = {query}`; elsewhere it runs `ShowSemanticSearchResult(query, "command")` (inline result, §3.10). Command ids `COMPOSE_ASK_AI` and `THREAD_MESSAGES_ASK_AI` exist in the enum but have no handlers in this build.

### 4.3 Thread Summary

- Data: `thread.superhumanData.summary = {singleLine, multiLine, lastMessageId, updatedAt, firstSeenAt}`; only shown when `summary.lastMessageId` equals the last visible message id (stale summaries are ignored until refreshed). Local tree `summarizedThreads[threadId] = {isSummaryExpanded, isLoading, feedbackSent, manuallyTriggered, lastMessageId}`.
- Collapsed label = `singleLine`; expanded label = "Summary". Hover tooltip `"{Expand|Collapse} Summary  I"`; chevron only visible on hover (always when expanded). Clipboard icon (expanded, on hover) copies `text/plain` = multiLine, `text/html` = rendered; confirmation "Summary copied to clipboard."
- Multi-line rendering: split lines, drop empty "- " bullets, markdown → HTML, URLs in link text truncated, `li` elements date-decorated (`span.sh-date[data-date-isostring]`), click or hover-intent (sensitivity 7, interval 100) on a date opens See Your Day (`source MESSAGE_DATE_FOCUS`).
- Shortcuts: `i` in thread regions toggles expand/collapse (metric `ui.thread_summary_toggle`); `escape` collapses when expanded; `i` in the thread list opens the highlighted thread with summary (`ShowThreadSummaryAction`) when `canActivateAIFeatures()`. Commands: `TOGGLE_SUMMARY` title "Summarize Conversation" (no summary yet; alias "TL;DR") / "Show Summary" (summary exists, unseen) / "Expand / collapse Summary" (alias "Toggle Summary"); `COPY_SUMMARY` "Copy Summary" (alias "Copy TL;DR"). Hint after manual summarize: "Next time, just hit I to summarize!"
- Loading: "Summarizing…" while `isLoading` (set by `ai.tldrSync` with `manuallyTriggered: true`); auto-expands once the manually-triggered summary arrives. Summary is marked seen (`markSummaryAsSeen`) when first displayed and `updatedAt` within 90 days.
- Education: `DismissableTooltip` "TL;DR" shown once (`hasShownExpandSummaryTooltip`; legacy localStorage `${email}:hasDismissedExpandSummaryTooltip` migrates), positioned at `left = button.right + 12px`, `top = button.top − 4px`, re-measured on resize; dismissed on first expand.
- Feedback (thumbs) → dialog `TLDR_FEEDBACK` (checkbox list §6; header "Thank you for your feedback!"; notification "Feedback sent!").
- Auto-summaries require `ai/enabled && ai/tldrEnabled` (`isAiTldrEnabled`); enabling runs `EnableAndBackfillSummariesAction` → `ai.enableTLDR`.

### 4.4 Instant Reply / Auto Draft chips (`AutoResponses`)

- Data: `thread.superhumanData.autoResponses` → `responses[]` of `{short, long, source: "prompter" | "agent", hasRetrievals, draftSources?: [{type,title,date,snippet,iconUrl,…}], enriched, feedbackSent}` plus optional `instantEventResponse {short, long}`. `source === "prompter"` ⇒ Instant Reply; `"agent"` ⇒ Auto Draft (`ui_element_variant auto_drafts_respond` / `auto_drafts_availability` when a meeting proposal exists). Drafts created from a chip carry label `AUTO_DRAFT`, attribute `autoDraftKind` (e.g. `INSTANT_REPLY`), and `AI_AGENT_DRAFT_EDITED` once edited. Active chip index persists at userdata path `threads/{threadId}/autoResponses/activeChipIndex`. Tree: `autoResponsesActive = {messageId, responses, isLoading, activeChipIndex}`.
- Gate: `account.canUseAIAutoResponses()`; region `AUTO_RESPONSES` becomes the focus target when tabbing out of the message body.
- Chip text = `short` with trailing periods stripped. Hovering (hover-intent 10ms) or focusing a chip previews `long` in `.AutoResponses-long` (only when no draft exists yet) and calls `onHover(response)` so the thread pane can preview the reply; hover-out reverts to the active/focused chip. Active chip = chip whose auto draft exists and is unedited.
- Click/`enter` on a chip → `_selectResponse({popItOut:false, focusedReply:false, forward:false})` which inserts `long` as a reply draft; if the chip is already active with an unedited auto draft and has dropdown items, `enter`/click opens the dropdown (or the sources popover when "Sources" is the only item).
- Dropdown items: "Sources" (if `draftSources.length` with connector-sources flag, else `hasRetrievals && canUseAIAgent()`), "Good response", "Bad response" (hidden when `feedbackSent` or when the exposed-feedback flag renders "How is this draft?" inline). Keyboard inside dropdown region `AUTO_RESPONSES_DROPDOWN_MENU_{i}`: `up`/`down` move, `enter` activate, `escape` close (restores focus region `AUTO_RESPONSES`).
- Chip-row shortcuts (region `AUTO_RESPONSES`): `right`/`tab` next chip (wrap; after last → compose form if a draft is active (`FocusComposeFormAction` entry TO), else Instant Event chip, else calendar RSVP region if present); `left`/`shift+tab` previous (from first → Instant Event chip, or compose form POP_ACTION when a draft is active); `enter` select; `shift+enter` / `shift+a` select popped-out; `a` reply-all inline; `r` reply (focused reply); `shift+r` reply popped-out; `f` forward; `shift+f` forward popped-out; `escape` → focus the message. Hint after insert: "Next time, hit tab then enter to insert Instant Reply faster!" (`INSTANT_REPLY`), "…to create an Instant Event faster!" (`INSTANT_EVENT_FROM_INSTANT_REPLY`).
- Feedback: Instant Reply → dialog `AUTO_RESPONSES_FEEDBACK {index, chipText, autoDraftBody, isPositiveFeedback}` (checkboxes §6, plus "who should it have replied to" contact pick excluding self and `reminder@superhuman.com`, free-text suggestion, comments, permission checkbox). Auto Draft → `AUTO_DRAFT_FEEDBACK {trigger, index, chipText, autoDraftBody, isPositiveFeedback, hasMeetingProposal, draftId, autoDraftKind, threadId, usesConnector}`; discard-draft trigger asks "Why did you discard the Auto Draft?" (multiselect) and scheduling variants add the `ee1` options. Exposed feedback tooltip "Give feedback on this auto draft"; command "Give Feedback on Auto Draft".
- Regenerate: `ai.reprocessTLDR` (`regenerateAutoResponses`) → shows "Refreshing…" (`isLoading`).
- Sources popover (`Ur`): tethered to the chip; lists `draftSources`; CTA "Connect apps for smarter Auto Drafts" opens connectors; closes on outside click / escape; cleanup timers on unmount.

### 4.5 AI Home

- Region `AI_HOMEPAGE`. Tasks come from userdata sync (`user.tasks` on initial sync, `tasks` delta + `lastRefreshedAt`) → event `AI_HOMEPAGE_TASKS`; ranked by `getRankedTasks` (page.js:353473): tasks that are `discardedAt`/`completedAt`, older than 2 weeks (`createdAt`) or with `score < 0.4` are dropped; `score ≥ 0.7` → **Priority** (sorted score desc, received-at desc, `externalId` asc), otherwise **Suggested** (sorted received-at desc, score desc, `externalId` asc) and grouped by `getTaskDateGroupLabel` → "Today" / "Yesterday" / "Earlier this week" / "Last week" / "Earlier this month" / older month labels (received-at = `messageReceivedAt`, falling back to `createdAt`; week start follows the calendar setting). `isNew` = no `openedAt`.
- Shortcuts (region): `k`/`up`/`p` previous, `j`/`down`/`n` next (repeaters), `enter` open (`OpenTaskAction`, stores `aiHomepage.selectedTaskIndex`), `e` mark done, `#` dismiss/remove, `escape`/`backspace` back (`NavigateBackAction`; disabled when AI Home is the default view), `left` label switcher, `mod+up` / `home` / `g g` jump to top, `mod+down` / `end` / `shift+g` jump to bottom (page.js:354010). Mouse move over a card focuses it. Focused card scrolls into view (`block: nearest`) when the region has focus. Status updates → `tasks.updateStatus {externalId, openedAt, discardedAt, completedAt}`.
- Reordering animates cards from their previous Y to new Y (150ms). The `AIHomepage-focus-highlight` slab follows the focused card via CSS anchor positioning (`.suggested` when the focused card is in the Suggested section).
- Personalize menu ("Show more like this"/"Show less like this") opens `AIHomepagePersonalizeDialog` pre-filled with `Emails from @{sender}` mention HTML; `Enter` saves, `Shift+Enter` newline, `Escape` cancels; max 500 chars; on save notification "Personalization updated." with action "Personalization Settings" (opens Personalization settings, category `home`).

### 4.6 Knowledge Base

- View: a pseudo-label/matcher `isKnowledgeBase()`; thread-list search (`/`, `mod+/`, `&`) is disabled in this view. Sections `team` and `private` with sortable columns (`knowledge_base_file_type`, `knowledge_base_mru`, `author`; arrow flips for ascending). Items: click opens `KNOWLEDGE_BASE_DIALOG` in edit mode; `enqueued` shows spinner; `error` shows error copy.
- Adding: drag-and-drop anywhere in the list (`handleFileDrop(files, "team"|"private")`), header buttons "Add file" / "Add link" (`div.ThreadListKnowledgeBase-Actions > button.ThreadListKnowledgeBase-Actions-{attachment|url}-button > icon(small) + span.KnowledgeBase-action`, page.js:355090; disabled offline with tooltips "You can't add files while offline." / "You can't add links while offline."; the link button is hidden when `account.isTeamWebSearchDisabled()`; metric `ui.knowledge_base {ui_action: click, ui_selection: add_attachment|add_url, ui_entry_point: knowledge_base_header, list_type: knowledge_base}`; the file button clicks a hidden `<input type=file>` and afterwards scrolls to the private section), command-palette commands "Add File to Knowledge Base" / "Add Link to Knowledge Base" (page.js:348909/348927; `ADD_TEXT_TO_KNOWLEDGE_BASE` exists only as an id), empty-state link. File validation order: extension must be in the accepted map (else "The file format {ext} is not supported. Please try uploading a different type of file."), size ≤ 50 MB (`0x3200000` bytes; "This file is too large to upload. The maximum file size is 50 MB."), non-empty ("This file has no content. This can happen if you attach a file while it is being saved. Please try again."); MIME is coerced to the map's first type when mismatched. Upload failure → "This file didn't upload. Please try again." Batch success → "{n} files added to Shared /Private Knowledge Base." (note: source has "Shared " with trailing space vs "Private" without). After upload the list scrolls to the section.
- Accepted extensions: `.c .cpp .cs .css .doc .docx .go .html .java .js .json .md .pdf .php .pptx .py .rb .sh .tex .ts .txt`.
- Link dialog: "Add Link" disabled until non-empty; `Share with team` toggle; on save `knowledgeBase.upsert`. Edit dialog: name editable only by owner when not enqueued/error; `Delete` → `knowledgeBase.delete` (error "Sorry! We couldn't delete this item."); update error "Sorry! We couldn't update this item."; generic "Could not save to Knowledge Base" / "Sorry! Failed to upload to the Knowledge Base."
- Error copy by `errorType` (`JK`): url `requires-signin|unscrapable` → PRIVATE_LINK, `blocked` → BLOCKED_LINK, `empty|no-content` → EMPTY_LINK, default → DEFAULT_LINK; attachment `empty` → EMPTY_ATTACHMENT (long variant in dialog), `duplicate` → "The file cannot be added because '{name}' already exists." (+ " To add it to the Knowledge Base, please rename the file and try again." in dialog), default → DEFAULT_ATTACHMENT; other → "Failed to add."
- Right pane helper lists key hints "Write with AI ⌘ j" and "Ask AI ?" and (self-personalization flag) a "Personalization" link opening Personalization settings (`KNOWLEDGE_BASE` source).

### 4.7 MCP

- Command palette: "MCP (connect your AI tools to Superhuman Mail)" opens `MCP_SETTINGS` dialog; "Superhuman Mail MCP" alias. Connector buttons log `ui.modal {ui_selection: claude|chatgpt}`. Public URL `https://mcp.mail.superhuman.com/mcp` with copy button. "Learn more" → help article `49810745762067-Superhuman-Mail-MCP-Server`.
- `GenerateMCPTokenCommand` (palette, `GENERATE_MCP_TOKEN`): prompt "Enter a name for the MCP token"; footer action `Generate token "{name}"` → `mcp.generateToken {token_name}` → `{token}` copied with confirmation "MCP token copied to clipboard."; failure alert "Failed to generate MCP token.".
- `/mcp/link?requestId=…` flow (LogIn component with `linkRequestId`): fetch owner via `mcp.linkInfo` → heading "Sign in to connect your AI assistant" (or "Sign in to finish connecting" in checkout context; "Connect another account to Superhuman Mail" when linking an additional account, with consent content); buttons "Sign in with Google" / "Sign in with Microsoft" (or "Continue with …" when an external auth id is present); after OAuth `mcp.linkConfirm {requestId}`; success heading "Done! Account successfully connected."; errors "We couldn't find a Superhuman Mail account connected to your email address." etc.; social-proof variant swaps the aside for the Brex quote and shows a logo carousel; loading shows the 60px spinner.

### 4.8 Activation, setup progress, education

- `ConfirmAIEnabled(settingKey?)` action: if `ai/enabled && ai/tldrEnabled && !ai/askAIEnabled` → dialog `AI_UPGRADE`; new flow → dialog `AI_ACTIVATE` (feature sections; "Activate Superhuman AI?" / "Update Superhuman AI?" / "Enable Superhuman AI"); legacy flow → `ConfirmAction` titled "Superhuman AI 💖" (variants: "Superhuman AI just got an upgrade! 💖", "Upgrade Superhuman AI to join the waitlist!", "Enable Superhuman AI to join the waitlist!") with privacy paragraphs and "Learn more »" link, ok "Let's go! ✨", cancel "No thanks". Confirm → `settings.set("ai/enabled", true)`, `backend.enableAI()` (`ai.enable`), `EnableAndBackfillSummariesAction`, then `AI_SETTINGS` dialog on first setup (`aiSettingsFirstTimeSetup`) and returns to the originating settings dialog (reminders / auto drafts / auto labels / personalization). Disabling → `ai.disable`, hint "Deactivated Superhuman AI".
- Setup progress nudge (`AISetupTooltip`): steps `SETUP → COMPOSE → AUTO_SUMMARIZE → INSTANT_REPLY` advance every 5s, then `ASK_AI ↔ NOTIFY_INFO` alternate every 10s until the backfill completes; copy map in §6. Ring shows fixed 45% progress. Completion: basic modal (no Ask AI feature) or Ask AI modal (`askAIEnabled && semanticSearchBackfill.status === "completed"`); members < 7 days old get the education variant. "Try it!" opens WWAI (`OpenAIPromptAction`) or focuses/opens the Ask AI sidebar. Close clears setup state (`clearAISetup`) once backfill is done.
- Writing-style analysis nudge (`AIAnalyzingVoiceTooltip`): `ai.analyzeWritingStyle` with ring progress `aiProgressRingPercentage`; copy "Setting up Superhuman AI…" → "Superhuman AI is ready to use" (animated checkmark) / "AI setup couldn't be finished." + "RETRY". Occupation prefill via `ai.populateOccupation {fullName}`. Personalization "writing style" moderation: "Can’t save writing style" / "Your writing style includes content the AI assistant can’t use when drafting emails. Rewrite it and save again." (`personalization.moderateInput`).
- `AI_SETTINGS` dialog (`AISettingsDialog`, page.js:334058; palette command `AI_SETTINGS` "Superhuman AI Settings", shown only when `hasEnabledAI()` and hidden under `SELF_PERSONALIZATION`): `Dialog.Dialog-AI-Job[.loading]` with header "Write with AI" (`hideClose`), or rendered inline (`showInline`) inside the activation flow. `div.Dialog-subheader > p.Dialog-text` "Superhuman AI writes best when it knows a little about you." `<br>` "Please enter your job title, company name, and company description." Fields (`Dialog-field-label` → `input.Dialog-input` placeholder): "Job title:" → "e.g. Product Manager", "Company name:" → "e.g. Superhuman", "Company description:" → "e.g. the most productive email app ever made", "Greeting:" → "e.g. Hi,", "Signoff:" → "e.g. Best,". First-time setup (`aiSettingsFirstTimeSetup` or inline) prefills via `ai.populateOccupation` (`Loading-skeleton` while `populatingJobFields`) and labels the actions "Skip" / "Save" (tabIndex 4/5), otherwise "Cancel" / "Save" (6/7). Save writes `ai/position`, `ai/company`, `ai/companyDescription`, `ai/greeting`, `ai/signoff`, then (without `NEW_AI_ONBOARDING` and no `aiVoice` yet) shows the writing-style analysis nudge. Feature list `H5` shown in the first-time variant: "Auto Reminders" / "We'll automatically remind you of emails that need a follow-up.", "Auto Drafts" (Business) / "When we remind you to follow up, we'll automatically write an email reply for you. Simply edit, then send.", "Auto Labels" / "We'll classify emails into categories like marketing, cold pitches, and social updates — so you can focus on what matters most.", "Ask AI" (Business) / "Get rapid answers without remembering senders or guessing keywords. Stop searching, start asking!", "...and so much more!".
- `AI_UPGRADE` dialog (`AIUpgradeDialog`, page.js:370855): `Dialog.Dialog-AI-Upgrade[data-origin-mode=dark][data-origin-theme=superhuman]` → `div.Dialog-AI-Upgrade-scrim` + `button.Dialog-AI-Upgrade-close` (✕) + `div.Dialog-AI-Upgrade-wrapper > div.Dialog-AI-Upgrade-content-row > (div.Dialog-AI-Upgrade-content > h1.Dialog-AI-Upgrade-header "Ask AI " img.emoji[alt="brain emoji"] + p "Find, write, schedule, or ask anything. No need to remember senders, guess keywords, or scan subject lines." + p 'Just ask "where\'s the offsite" or "reply with 3 coffee spots near the office". Ask AI will find what you need…' + a "Learn more »" + div.Dialog-AI-Upgrade-actions > button.Dialog-AI-Upgrade-button) + img.Dialog-AI-Upgrade-image[alt="Ask AI image"]` + `div.Dialog-AI-Upgrade-disclaimer` ("Enabling Ask AI gives Superhuman Mail permission to encrypt and store your emails through a trusted third-party vendor." `<br>` "Superhuman Mail partners with OpenAI, Anthropic, and Google, who do not retain your data…"). Action button: feature `ai.ask_ai` available → "Let's go!" + sparkle emoji (accepts `aiConfirmEnabled`); else "Upgrade" 🚀 (`isAllowedToChangeTier` → `UpgradeBillingTierAction("ask_ai_upgrade_modal")`) / "Request Upgrade" 🚀 (`requestTierUpgrade`) / "Upgrade Requested" (disabled). Metric `ui.upgrade_modal_click {type: ask_ai, action: close|upgrade|accept}`; the button is auto-focused.

### 4.9 Auto Draft sources report

Dev/debug dialog "Auto Draft Sources" built by `buildAutoDraftSourcesReport({threadId, autoResponses, autoDraft})`; chips list each response with `index`, `short`, `source`, `hasRetrievals`, `isActive`, `sources` (= `draftSources`). Copy action → "Auto draft sources copied to clipboard"; related "Agent session debugger link copied to clipboard". Missing values render "—".

### 4.10 AI triage summary

- Data: `thread.superhumanData.triageSuggestion = {emailCategory, taskDescription, actionType, lastMessageId, action}` (sync-delivered next to `summary`). Categories (`eeV`): "Promotional Email", "Resolved Email", "FYI Email", "Scheduling Email", "Action Email". Suggested action (`getSuggestedAction`): Promotional → "Unsubscribe"; Resolved → "Mark Done"; taskDescription "no tasks" / FYI / actionType "no action" → "Review, then Mark Done"; actionType "answer question" → "Reply"; "open link" → "Open Link"; else none.
- On mount for the actionable thread it writes `aiTriageActive = {triageSuggestion, feedbackSent:false, actionLocation, isLoading:false}` and logs `log.ai_triage__email_category {email_category, suggested_action, thread_id, location}`; cleared to `null` on unmount. `actionLocation === "bar"` suppresses the key hints.
- Feedback (dialog `AI_TRIAGE_FEEDBACK`, `AITriageFeedbackDialog` page.js:370714): "How would you categorize this email?" dropdown ("Select a category", the five categories) + "What action would you take?" dropdown ("Select an action": Reply · Set a reminder · Open link · Mark done · Unsubscribe · Block · Other (please clarify in comments)) + Comments + "Share this conversation's contents with Superhuman"; submit logs `{message_id, action, email_category, location, …}`, sets `aiTriageActive.feedbackSent`, shows "Feedback sent!", sets `isLoading` and regenerates via `backend.generateSummariesRepliesTriages(threadId, true, true)` (= `ai.tldrSync {manuallyTriggered:true, forceProcess:true}`) → "Refreshing…".
- Dev toggles `DEVELOPER_TOGGLE_AI_TRIAGE_LOCATION` / `DEVELOPER_TOGGLE_TRIAGE_SUMMARY` exist as command ids only.

### 4.11 Dialog ids used by AI surfaces

`AI_AGENT_FEEDBACK`, `AI_AGENT_CREATE_DRAFT_FEEDBACK`, `AI_AGENT_CREATE_CALENDAR_EVENT_FEEDBACK`, `AI_CREATE_CALENDAR_EVENT_FEEDBACK`, `AI_COMPOSE_FEEDBACK`, `AI_TRIAGE_FEEDBACK`, `AI_HOMEPAGE_TASK_FEEDBACK`, `AI_HOMEPAGE_PERSONALIZE`, `SEMANTIC_SEARCH_FEEDBACK`, `TLDR_FEEDBACK`, `AUTO_RESPONSES_FEEDBACK`, `AUTO_DRAFT_FEEDBACK`, `AI_SETTINGS`, `AI_ACTIVATE`, `AI_UPGRADE`, `AI_CMEK_REVOKED`, `PERSONALIZATION_SETTINGS`, `KNOWLEDGE_BASE_DIALOG`, `MCP_SETTINGS` (page.js:127726). Command ids: `WRITE_WITH_AI`, `ASK_AI`, `NEW_AI_CONVERSATION`, `RUN_IN_ASK_AI`, `COMPOSE_ASK_AI` (unused), `THREAD_MESSAGES_ASK_AI` (unused), `TOGGLE_SUMMARY`, `COPY_SUMMARY`, `AI_SETTINGS`, `ACTIVATE_AI`, `DEACTIVATE_AI`, `UPGRADE_AI`, `MCP_SETTINGS`, `GENERATE_MCP_TOKEN`, `ADD_FILE_TO_KNOWLEDGE_BASE`, `ADD_LINK_TO_KNOWLEDGE_BASE`, `ADD_TEXT_TO_KNOWLEDGE_BASE` (unused), `SELF_PERSONALIZATION`, `CUSTOM_AGENT_BUILDER`, `SEND_AUTO_DRAFT_FEEDBACK[_COMPOSE]`, developer: `DEVELOPER_SHOW_AUTO_DRAFT_SOURCES`, `DEVELOPER_DEBUG_AGENT_SESSION[_DEBUGGER]`, `DEVELOPER_COPY_AGENT_SESSION_DEBUGGER`, `DEVELOPER_REGENERATE_AUTO_RESPONSES`, `DEVELOPER_CLEAR_AUTO_RESPONSES_DATA`, `DEVELOPER_CLEAR_SUMMARY_DATA`, `DEVELOPER_SHOW_ASK_AI_COMPLETE_MODAL`, `DEVELOPER_SHOW_UPGRADE_AI_DIALOG`, `DEVELOPER_IMPORT_AI_HOME_TEST_EMAIL`, `DEVELOPER_TOGGLE_AI_TRIAGE_LOCATION`, `DEVELOPER_TOGGLE_TRIAGE_SUMMARY`.

---

## 5. Data & API touched

### 5.1 Endpoints (`/~backend/v3/…`, JSON POST unless noted; SSE where marked)

| Endpoint | Request body | Response / notes |
|---|---|---|
| `ai.compose` (legacy WWAI) | `{instructions, draft_content, draft_content_type, draft_action, thread_content, subject, to, cc, bcc, thread_id, last_message_id}` (`bypassOfflineDetection: true`) | `responseType: "stream"`; non-200 → "Error from AI Compose: {status} {statusText}"; missing body → "Missing stream in response"; `response.body.getReader()` is fed to the same `_streamResponse` generator as `composeEdit` (page.js:149656): TextDecoder, buffer split on `\n`, only `data: ` lines are consumed (anything else → Bugsnag "OpenAI non-data line"); each line body is an OpenAI chat-completion chunk: `data: [DONE]` ends the stream, otherwise `JSON.parse` → `{choices: [...]}` (page.js:149679); a `SyntaxError` means a partial chunk — it is buffered and prefixed to the next line (metric `log.openai_incomplete_chunk`), any other parse failure → Bugsnag "OpenAI stream failure" |
| `ai.composeEdit` (transforms / instruct) | `{action_type, content, content_type, thread_id, last_message_id, to, cc, bcc, session_id, local_datetime, question_event_id, instructions, selected_text, retry_count, draft_id}`; header `x-superhuman-request-id` | SSE stream (`_streamResponse`) |
| `ai.composeAgentic` (write mode, agentic) | `{instructions, session_id, local_datetime, timezone, question_event_id, user, draft_action, content, content_type, thread_id, last_message_id, thread_content, subject, to, cc, bcc, action_type, interactive, stop_at_handoff?, ephemeral_session?, selected_text, retry_count, draft_id}` | SSE (`_streamAgenticResponse`, `data: END`) |
| `ai.askAIProxy` (Ask AI) | SSE via fetch-event-source; headers `Accept: text/event-stream`, `x-superhuman-session-id`, `x-superhuman-user-email`, `x-superhuman-request-id`, `x-superhuman-device-id`, `x-superhuman-version`, `Authorization: Bearer <idToken>`; body `{session_id, question_event_id, query, chat_history, user:{provider_id,email,name,company,position}, local_datetime, timezone, current_thread_id, current_thread_messages, available_skills:["filter","schedule","multiMessage","draft","displayThoughts","allDayEvents"]}` | messages are JSON events (or `END`); `{error}` → FetchError; connect timeout 30s, heartbeat 6s → `{code:504, error:"connect-timeout"|"heartbeat-timeout", message:"Connection lost. Please try again."}` |
| `ai.semanticSearchProxy.suggestions` | `{session_id, query, name, company, chat_history, retrievals}` | follow-up suggestions |
| `ai.semanticSearchProxy.user/{providerId}?local_datetime=` | GET | warm-up; throttled 1h |
| `ai.tldrSync` (metric name `ai.summarize`) | `{threadId, manuallyTriggered, forceProcess}` | triggers summary + instant replies for a thread (skipped for draft ids) |
| `ai.enableTLDR` | — | enable + backfill summaries |
| `ai.reprocessTLDR` | — (thread context) | regenerate auto responses |
| `ai.enable` / `ai.disable` | — | toggle Superhuman AI |
| `ai.analyzeWritingStyle` | — | kick off voice analysis |
| `ai.populateOccupation` | `{fullName}` | occupation guess for personalization |
| `ai.calendarDetails` | `{thread_content, local_datetime, timezone, stream_response:true, selected_date?}` | streamed event-details (Instant Event) |
| `translate.detectLanguage` | `{content}` | `{language_code}` (BCP-47; client uses the primary subtag) |
| `knowledgeBase.upsert` | `{mode:"new"|"edit", type:"url"|"attachment"|"text", id?, isShared, nameValue, url?, file?, source, isBatchUpload?}` (client request object passed through) | entity; attachments go through a thread modifier (`UPDATE_KNOWLEDGE_BASE_ENTITY`) |
| `knowledgeBase.delete` | `{id, draftId, entityType}` | |
| `userdata.writeAgentSession` | `{path:"users/{providerId}/agentSessions/{id}/discardedAt", value: ISO}` (discard); `…/discardedAt: null` + `…/updatedAt` (restore); `…/metadata: {sourceThreadId,…}` | |
| `userdata.amendAgentSessionEvent` | `{path:"users/{providerId}/agentSessions/{id}/events/{eventId}", value}` | |
| `userdata.promoteAgentSession` | `{agentSessionId, chipIndex}` | promotes an auto-draft agent session to a user-visible chat |
| `autoDrafts.previewEAScheduling` | settings preview payload | Auto Draft scheduling preview |
| `personalization.moderateInput` | `{…text}` | moderation for writing style |
| `tasks.updateStatus` | `{externalId, openedAt, discardedAt, completedAt}` | AI Home task state |
| `mcp.generateToken` | `{token_name}` | `{token}` |
| `mcp.linkInfo` | `{requestId}` (unauthenticated, email "unknown") | `{ownerEmail}` |
| `mcp.linkConfirm` | `{requestId}` (+ idToken) | 400 → account-link error mapping |

### 5.2 Sync-delivered data

- `thread.superhumanData.summary` `{singleLine, multiLine, lastMessageId, updatedAt, firstSeenAt}` and `thread.superhumanData.autoResponses` `{responses[], instantEventResponse?, activeChipIndex?}` arrive through the userdata/thread sync (`threads/{id}/summary`, `threads/{id}/autoResponses`) and are stored by the background worker (`saveSuperhumanDataAsync`).
- Userdata sync (`readUserDataWithPaging` / `syncUserData`) also returns `agentSessions` (upsert, or delete when `discardedAt`) and `user.tasks` / `tasks` for AI Home.

### 5.3 Settings keys

`ai/enabled`, `ai/tldrEnabled`, `ai/askAIEnabled`, `ai/styleGuide` (enables "Rewrite in my voice"), `ai/company`, `ai/position`, `ai/companyDescription`, `ai/greeting`, `ai/signoff`, `ai/semanticSearchBackfill/status` (`in-progress` | `completed`), `autoDrafts/meetingRequestsEAScheduling*` (Auto Draft "AI Prompt" editor), `hasShownAIComposeTooltip`, `hasShownExpandSummaryTooltip`, `billing/memberSince`. Feature flags referenced: `ai.ask_ai` (feature), `NEW_AI_ONBOARDING`, `PINNED_FOLDER_NAV`, `ADFR_CONNECTOR_SOURCES`, `EXPOSED_ADFR_FEEDBACK_BUTTONS`, `SELF_PERSONALIZATION`, `AI_HOME_DEFAULT_VIEW`, `ASK_AI_FROM_CMD_K`, `GO_IN_MAIL` (search-bar row says "Ask Superhuman Go"). Additional capability methods: `canUseAISemanticSearch()`, `isKnowledgeBaseEnabled()`, `hasEnabledAI()`, `isNonTeamUser()`, `isBundleCustomer()`. Account capability methods: `canActivateAIFeatures()`, `canUseAICompose()`, `canActivateAIAgent()`, `canUseAIAgent()`, `canUseAIAutoResponses()`, `isCmekKeyRevoked()`, `isTeamWebSearchDisabled()`.

### 5.4 Local SQLite: `agent_sessions`

```sql
CREATE TABLE agent_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  updated_at INTEGER NOT NULL,      -- epoch ms
  title TEXT NOT NULL,              -- "New Chat" until the first user event is persisted; then toSentenceCase(first user message) (sqlite_worker.js:60494)
  json TEXT NOT NULL,               -- serialized session (below)
  is_discarded BOOLEAN DEFAULT 0
);
CREATE INDEX … ON agent_sessions (is_discarded, updated_at);   -- createIndexQuery, sqlite_worker.js:39863
```
Worker queries (sqlite_worker.js:60482–60531): upsert `INSERT OR REPLACE INTO agent_sessions(id, updated_at, title, json, is_discarded)` only when the incoming `updated_at` is newer than the stored row; event append `UPDATE agent_sessions SET json = ?, updated_at = ?, title = ? WHERE id = ?` (also stamps `updated_at` into the JSON); metadata `UPDATE … SET json = ?`; discard `SET is_discarded = 1`; restore `SET is_discarded = 0, updated_at = ?, json = ?`; delete `DELETE FROM agent_sessions WHERE id = ?`; history list `SELECT * FROM agent_sessions WHERE is_discarded = 0 ORDER BY updated_at DESC LIMIT ?`.
`json` shape: `{agentSessionId, events: [{agentSessionId, speaker:"user"|"agent", payload:{event_id, session_id, content, finished, in_reply_to_event_id?, process?, tool?, retrievals?}}], metadata:{sourceThreadId?,…}, historyId:0, title, createdAt?, updatedAt}`. Service `agentSessions`: `getSession(id)`, `startLocalSession(row)`, `locallyPersistSessionEvent(event, id)`, `locallyPersistSessionMetadata(id, meta)`, `upsertSession`, `deleteSession`. Sidebar list `sidebarAIAgent.sessionHistoryList` is derived from this table (non-discarded, sorted by `updated_at`).

### 5.5 Client state tree (Baobab paths)

`sidebarAIAgent {uiState:{page, lastUsedUIContext}, context:[], sessionId, pendingInput, createDraftData, isExistingSession, sessionHistoryList, handoffMetadata, sourceThreadId}`, `sidebarAIAgentActiveSessionState {streaming, processState}`, `aiAgentSessionStates[sessionId]`, `semanticSearch {sessionId,…}`, `summarizedThreads[threadId]`, `autoResponsesActive`, `aiSetupStatus {show, currentStep, nextStepTimeoutId}`, `aiVoice`, `aiVoicePending`, `aiProgressRingPercentage`, `aiActivateDialog.source`, `aiSettingsFirstTimeSetup`, `aiSettingsCallback`, `knowledgeBase.pendingThreadIds`, `aiHomepage.selectedTaskIndex`, `leftPane {visible, activePanel}`, `drafts[id].composeState.createdWithPromptOpen`.

---

## 6. Strings (exact UI copy)

**Write with AI**: "Write with AI" · "Superhuman AI" · "AI drafting commands" · "Accept" · "Done" · "Retry" · "Improve writing" · "Fix spelling and grammar" · "Shorten" · "Lengthen" · "Simplify" · "Rewrite in my voice" · "Improve Writing" · "Edit" · "J" · "Describe how to edit the text" · "Write, find, schedule, or ask anything" · "Writing…" · "Writing" · "Thinking" · "Selecting" · "Searching" · "Example:" · "Close example" · "Find key insights from last quarter" / "Write a message sharing our progress" / "Schedule a follow-up with the team…" · "congratulate the team on the new website" / "callout brittany for a beautiful design" / "callout laurel and carlton for the timely launch" · "Hit Shift+Enter to add a new line" · "Stop response" · "Stopped as requested." · "Superhuman AI is not responding." · "Superhuman AI is not responding. Please try again later." · "OpenAI is not responding." · "OpenAI is not responding. Please try again later." · "Superhuman AI was unable to finish writing." · "Request timed out. Please try again." · "Something went wrong. Please try again." · "Superhuman AI is not available while offline" · "This draft is too long to rewrite." · "Share feedback on AI response" · "Sources" · "View sources" · "Write with AI got an upgrade!" · "Write with AI now adapts to your unique style for each recipient." · "It now mimics the tone, length, and structure from emails you've sent to those specific recipients." · "Shorten and remove jargon" · "Summarize this text" (selection-menu variants) · "AI Rewriter".

**Ask AI**: "Ask AI" · "New Ask AI Conversation" · "New Conversation" · "Chat History" · "Close" · "New conversation" · "Chat history" · "What can I help you with today?" · "Find, write, schedule, or ask anything..." (empty page, three dots) · "Find, write, schedule, or ask anything…" (chat footer, ellipsis) · "Ask a question" · "Ask AI is indexing your inbox, so answers may be incomplete. You can still use it in the meantime." · "Ask AI is indexing, answers may be incomplete." · "Ask AI is not available offline." · "Ask AI is not available offline..." · "New: Ask AI can now read email attachments" · "Done thinking" · "Loading sources" · "Thinking…" · "Copy" · "Share feedback with Superhuman" · "Show sources" · "Hide sources" · "Email source" · "Empty email" · "Send message" · "Scroll to bottom" · "Discard conversation" · "{date} Chat" · "New Chat" · "Ask AI is not responding. Please try again later." · "Connection lost. Please try again." · "Ask AI is unavailable" · "Share feedback on Ask AI" · "Skip the search. Just ask AI." · "Ask AI preview" · "Ask Superhuman Go" (replaces the "Ask AI" label of the search-bar `AutoCompleteItem-AI` row when flag `GO_IN_MAIL` is on, page.js:358997).
Suggestions: "How do I create a Split Inbox?" · "How do I create an Auto Label?" · "How do I add another account?" · "How do I add team members?" · "How do I edit my profile?" · "How do I share a conversation?" · "How do I connect Salesforce?" · "Help me write a new draft" · "Schedule 15 mins for a quick task" · "When is my next flight?" · "Draft a reply to this email" · "Summarize each company I'm meeting today" · "How much time did I spend with client x this week?".
Draft/event cards: "Replying to: " · "Open thread" · "To" / "Cc" / "Bcc" · "From" / "From: " · "Show more" / "Show less" · "Send" · "Insert Draft" · "Replace Draft" · "Go To Draft" · "Create Draft" · "Current Draft" · "Sent" · "Edit" · "Save" · "Saved".
Tool status: "Searching emails" · "Finding availability" · "Searching web" · "Searching calendar" · "Searching contacts" · "Thinking harder" · "Matching your voice and tone" · "Checking Knowledge Base".

**WWAI / Ask AI feedback dialogs**: "Thank you for your feedback!" · "What issues did you notice?" · "Comments" · "Anything else we should know?" · "Share this conversation's contents with Superhuman" · "Cancel" · "Skip" · "Send" · compose reasons (§4.1.5 `eeg`) · Ask AI reasons (§4.2.5) · draft-card reasons (§4.2.6) · "Which email or Knowledge Base should the answer have referenced?".

**Command palette / misc**: "Ask AI \"{query}\"" (RUN_IN_ASK_AI) · "Superhuman AI Settings" · "Activate Superhuman AI" · "Deactivate Superhuman AI" · "Upgrade Superhuman AI" · "Add File to Knowledge Base" · "Add Link to Knowledge Base" · "Add file" · "Add link" · "You can't add files while offline." · "You can't add links while offline." · "Private Knowledge" · "Team Knowledge" · "Knowledge Base" (section titles) · "Auto Labels needs Superhuman AI." · "To personalize writing and scheduling, update Superhuman AI." · "Tell Superhuman AI how to write and schedule for you with" / "Tell Superhuman AI how to schedule for you with" · "Auto Drafts are only available on the Business plan. Please contact your admin if you'd like your team to upgrade." · "We're unable to access your Auto Archive settings. To gain access, please enable Superhuman AI." · "We're unable to access your Auto Label settings. To gain access, please enable Superhuman AI." · "AI Prompt" · "Preview" · "Loading preview" · "Add more context to generate a preview." · 'Describe how you want to reply. Use "quotes" for exact wording and {teammate} to include the selected name.' · "{n}/1000".

**AI settings / upgrade dialogs**: "Superhuman AI writes best when it knows a little about you." · "Please enter your job title, company name, and company description." · "Job title:" / "e.g. Product Manager" · "Company name:" / "e.g. Superhuman" · "Company description:" / "e.g. the most productive email app ever made" · "Greeting:" / "e.g. Hi," · "Signoff:" / "e.g. Best," · "Skip" · "Save" · "Cancel" · "Auto Reminders" / "We'll automatically remind you of emails that need a follow-up." · "Auto Drafts" / "When we remind you to follow up, we'll automatically write an email reply for you. Simply edit, then send." · "Auto Labels" / "We'll classify emails into categories like marketing, cold pitches, and social updates — so you can focus on what matters most." · "Ask AI" / "Get rapid answers without remembering senders or guessing keywords. Stop searching, start asking!" · "...and so much more!" · "Ask AI 🧠" · "Find, write, schedule, or ask anything. No need to remember senders, guess keywords, or scan subject lines." · 'Just ask "where\'s the offsite" or "reply with 3 coffee spots near the office". Ask AI will find what you need…' · "Superhuman Mail partners with OpenAI, Anthropic, and Google, who do not retain your data…" · "Upgrade" · "Request Upgrade" · "Upgrade Requested" · "Ask AI image" · "brain emoji" · "sparkle emoji" · "rocket emoji".

**AI triage**: "Promotional Email" · "Resolved Email" · "FYI Email" · "Scheduling Email" · "Action Email" · "Reply" · "Review, then Mark Done" · "Unsubscribe" · "Open Link" · "Mark Done" · "Review, then Mark Done with" · "Hit … to unsubscribe." · "Hit … to open the link." · "Hit … to reply." · "Hit … to Mark Done." · "There is no triage content for this email." · "Refreshing…" · "How would you categorize this email?" · "Select a category" · "What action would you take?" · "Select an action" · "Set a reminder" · "Open link" · "Mark done" · "Block" · "Other (please clarify in comments)".

**Thread summary**: "Summary" · "Summarizing…" · "Expand Summary" / "Collapse Summary" (tooltip text before the `I` key) · "Expand summary" / "Collapse summary" · "Copy" · "Copy summary" · "Summary copied to clipboard." · "TL;DR" · "Hit I in any conversation for a detailed summary." · "Summarize Conversation" · "Show Summary" · "Expand / collapse Summary" · "Toggle Summary" · "Copy Summary" · "Copy TL;DR" · "Next time, just hit I to summarize!" · feedback: "One line summary was too long" · "One line summary was too short" · "One line summary missed key points" · "Multi-line summary was too long" · "Multi-line summary was too short" · "Multi-line summary missed key points" · "Other" · "Thank you for your feedback!" · "Feedback sent!".

**Instant Reply / Auto Draft**: "Instant Reply" · "Refreshing…" · "Show response options" · "Sources" · "Good response" · "Bad response" · "How is this draft?" · "Give feedback on this auto draft" · "Give Feedback on Auto Draft" · "Connect apps for smarter Auto Drafts" · "Next time, hit tab then enter to insert Instant Reply faster!" · "Next time, hit tab then enter to create an Instant Event faster!" · feedback checkboxes: "Should have more directly answered the most recent message" · "Should have more directly answered the oldest message" · "Replied to the wrong person" · "Addressed the wrong topic" · "Replied in the wrong language" · "This message should not have Instant Replies" · "Not enough variety in replies" · "Other" · Auto Draft: "Why did you discard the Auto Draft?" · "The quality wasn't good enough" · "The message didn't need a follow-up or draft" · "This isn't the right time" · "Other" · "Suggested times that were not available" · "Failed to suggest times that were available" · "Suggested times outside of working hours" · "Did not want the draft to suggest times" · "Did not want to add a booking link" · "The draft was too formal" · "The draft was too informal" · "The draft was not in my voice" · "Didn't follow my Personalization settings" · "Didn't use the relevant Knowledge Base" · "Used the right Knowledge Base but gave an incorrect answer" · "Which email or Knowledge Base should the answer have referenced?" · "What issues did you notice with the Auto Draft?" · "Auto Drafts are only available on the Business plan." · "Auto Drafts need Superhuman AI." · "Auto Drafts need the newest version of Superhuman AI." · "Auto Draft Sources" · "Auto draft sources copied to clipboard" · "No auto responses are synced for this thread." · "No draftSources synced for this chip; use the agent session debugger for the full retrieval list." · "This chip did not cite any retrievals." · "Thread ID" · "Draft ID" · "Draft labels" · "Auto draft kind" · "Agent session ID" · "Active chip" · "Agent session debugger link copied to clipboard".

**AI Home**: "Good morning" / "Good afternoon" / "Good evening" · "Priority" · "Suggested" · "All clear. You're right on track!" · "Nothing else needs your attention right now." · "Mark Done" · "Mark done" · "Remove" · "Personalize Home" · "Show more like this" · "Show less like this" · "Describe emails, topics, or senders you’d like to see {more|less} often." · "Add a preference" · "Cancel" · "Save" · "Personalization updated." · "Personalization Settings" · "Emails from @{name}".

**Knowledge Base**: "Knowledge Base" · "Beta" / "BETA" · "Make Write with AI smarter, Auto Drafts more intelligent, and Ask AI more comprehensive." · "Upload files and links to your Private Knowledge Base or your Team Knowledge Base." · "Upload files to your Private Knowledge Base or your Team Knowledge Base." · "Examples to add:" · "Addresses and contacts" · "Company overviews and pitch decks" · "Help center links and product info" · "Pricing and discount sheets" · "Compliance and security documents" · "Customize how Superhuman AI writes and schedules for you using Personalization." · "Team Knowledge Base" · "Knowledge base source" · "Add File to Knowledge Base" · "Add Link to Knowledge Base" · "Type" · "Updated" · "Owner" · "Sorted ascending" / "Sorted descending" · "Syncing" · "Link" · "File" · "Text" · "Me" · "Enter Link" · "Enter Name" · "Add links with useful reference content — like your company site, help center, or blog. We'll automatically include all pages from the same domain to get smarter drafts with Write with AI and better answers from Ask AI." · "Content from this link will be retrieved live when it is needed for Superhuman AI." · "Share with team" · "Add Link" · "Private Knowledge" · "Team Knowledge" · "Name" · "Includes this page and all subpages" · "Delete" · "Save" · "The file could not be added. Something went wrong." · "Want to share a Knowledge base with your team?" · "Add to Team." · "Drop anything here to add it." · "Drop anything here, or add a link." · "Add knowledge here to unlock smarter AI responses for you and your whole team." · "Tell us about you or your business to get smarter AI responses." · "{n} files added to Shared Knowledge Base." / "{n} files added to Private Knowledge Base." · "Something went wrong…" · error copy per §4.6 (PRIVATE_LINK "The link cannot be added because it's private. Please try uploading a PDF instead.", BLOCKED_LINK "The link cannot be added because it blocks AI assistants from reading its content.", EMPTY_LINK "The link cannot be added because it doesn't contain any readable text. Please try uploading a PDF instead.", DEFAULT_LINK "Failed to add the link. Please try uploading a PDF instead.", EMPTY_ATTACHMENT "The file cannot be added because it doesn't contain any readable text.", EMPTY_ATTACHMENT_LONG "… If it's an image or a scanned document, please try uploading a version with selectable text instead.", DEFAULT_ATTACHMENT "The file cannot be added.", "Failed to add.").

**MCP**: "MCP" · "MCP (connect your AI tools to Superhuman Mail)" · "Superhuman Mail MCP" · "Drive Superhuman Mail from Claude, ChatGPT, or any AI tool. Then, you can build powerful workflows for email and calendar. For example:" · "\"draft followups for today's meetings\"" · "\"every morning, summarize my newsletters and send a digest\"" · "\"follow up with folks who opened but didn't reply to my pricing email\"" · "\"what should I know for my external meetings today?\"" · "You can connect multiple Gmail and Outlook accounts to the Superhuman Mail MCP." · "Connect with one-click" · "Claude" · "ChatGPT" · "Or, add it to any AI tool" · "Add Superhuman Mail MCP to your AI tool using the public URL." · "https://mcp.mail.superhuman.com/mcp" · "Authenticate in your browser with your Mail account." · "Search, draft, and send with Mail context anywhere." · "Learn more" · "Enter a name for the MCP token" · "Generate token \"{name}\"" · "MCP token copied to clipboard." · "Failed to generate MCP token." · "MCP server disabled" · "Sign in to connect your AI assistant" · "Sign in to finish connecting" · "Connect to Superhuman Mail" · "The most powerful email and calendar assistant for Gmail, Outlook, and Google Calendar." · "Connect another account to Superhuman Mail" · "Done! Account successfully connected." · "We couldn't find a Superhuman Mail account connected to your email address." · "Sign in with Google" / "Continue with Google" · "Sign in with Microsoft" / "Continue with Microsoft" · "Try again" · "Trusted by teams at" · "Customer logos" · "Didn’t start this sign-in? Don’t continue — email security@superhuman.com" · Brex quote (§2.7) · "Ben Terrill" · "Senior Director of Customer Success".

**Activation / setup**: "Superhuman AI 💖" · "Superhuman AI just got an upgrade! 💖" · "Upgrade Superhuman AI to join the waitlist!" · "Enable Superhuman AI to join the waitlist!" · "Activate Superhuman AI?" · "Update Superhuman AI?" · "Enable Superhuman AI" · "Superhuman AI Settings" · "Superhuman AI can now automatically summarize and suggest instant replies for your emails." · "Superhuman AI automatically summarizes emails, suggests instant replies, and can write in your voice & tone." · "To do this, we use OpenAI, Anthropic, and Google." · "To do this, we use OpenAI, Anthropic, and Google to create summaries and identify your writing style." · "OpenAI, Anthropic, and Google do not retain your data or use it to train models." · "Learn more »" · "Let's go!" · "No thanks" · "Enabling Ask AI gives Superhuman Mail permission to encrypt and store your emails through a trusted third-party vendor." · feature sections: "Auto Labels" / "We'll classify emails so you stay focused. You can even make your own Auto Labels with AI prompts." · "Auto Drafts" / "We'll automatically draft every follow-up email. You can simply edit, then send." · "Auto Reminders" / "We'll automatically remind you to follow-up. You'll never drop the ball again." · "Instant Reply" / "Imagine waking up to an inbox where every email has a draft reply. You would simply edit, then send." · "Write with AI" / "Just jot down some phrases, and we'll turn them into a full email. Best of all, the email sounds like you." · "Instant Event" / "Create an event from an email with just one tap. No more back and forth; no more copy and paste." · "Split Inbox & Auto Labels" / "Split your inbox into tabs using your own Auto Labels. Get through emails of the same type, at the same time." · "Included in Business plan" · setup steps: "Setting up Superhuman AI…" · "Write with AI is ready…" · "Auto Summarize is ready…" · "Instant Reply is ready…" · "Setting up Ask AI…" · "We'll let you know when it's done!" · "Superhuman AI is ready!" · "Superhuman AI is ready to use" · "Write, summarize, reply, schedule, and more. All in your own voice and tone. Try it out!" · "Just hit ⌘ J in any draft." · "Ask AI has indexed your inbox!" · "Get complete answers about the past five years of your email without searching, scanning, or guessing." · "Just hit ? to Ask AI." · "Try it!" · "Ask AI is ready to help" · "Search your inbox, calendar, and the web." · "Then, draft, schedule, and send — all in one go." · "Learn about Superhuman Mail" / "\"How do I create a Split Inbox?\"" (New badge) · "Search your inbox" / "\"When is my next flight?\"" · "Take actions faster" / "\"Schedule a follow-up with Nicole\"" · "New" · "AI setup couldn't be finished." · "RETRY" · "Deactivated Superhuman AI" · "Move faster with Superhuman AI" · "Ask AI, Auto Drafts, HubSpot & Salesforce integrations, and more." · "Superhuman AI writes best when it knows a little about you." · "Can’t save writing style" · "Your writing style includes content the AI assistant can’t use when drafting emails. Rewrite it and save again." · billing tooltip "Includes use of Ask AI, Write with AI, Instant Reply, Auto Drafts, Auto Labels, AI Summaries, and the Superhuman Mail MCP.".

---

## 7. Implementation notes for the clone

1. **One `AIStreamClient`** abstraction: `stream(endpoint, body, {signal, onEvent, heartbeatMs=6000, connectMs=30000})` that yields parsed JSON events, treats `data: END` as completion, maps timeouts to `{code:504,error:"heartbeat-timeout"|"connect-timeout",message:"Connection lost. Please try again."}` and surfaces `{error}` payloads as `SSEStreamError`. Both WWAI (`composeAgentic`/`composeEdit`) and Ask AI (`askAIProxy`) sit on it. The LLM backend can be swapped later as long as it emits this event protocol (content deltas, `tool`, `process`, `thinking`, `retrievals`, `<create-draft>` XML, `BODY_START` marker, `END`).
2. **Shared primitives**: `AIAgentThinkingText` (600ms tick, 8-tick phrase rotation, phrase lists `Tt`/`Tm`), `Feedback` (12px thumbs, HoverTrigger tooltips, pin to window), `AIStopButton` (Enter/Space, tabIndex 2), `SendArrowCircle`, `SparkleGlyph` (54×54, gradient variant), citation bubble renderer, gradient-border utility class.
3. **WWAI** lives inside the compose form and streams directly into the Squire editor (`streamDirectlyToEditor`, `prepareEditorForStreaming`, `resetStreamingState`); keep a preview history stack so Retry/transform replace the current entry and Accept collapses it. Use `aria-activedescendant` to point at the highlighted menu button. Register `mod+j` toggle semantics exactly as §4.1.1. Run `translate.detectLanguage` (or a local heuristic) before drafting and pass the language into the prompt.
4. **Ask AI** is a left-pane panel; model the three pages + state tree in §5.5. Persist every session to `agent_sessions` locally first, then mirror via `userdata.writeAgentSession`-style paths so history survives reloads. Reuse the same `AIAgent` chat component in the floating 350×240 container for the search-bar flow.
5. **Thread summary** is purely data-driven from `superhumanData.summary`; the clone's backend must produce `singleLine` + `multiLine` (markdown bullets) per thread and bump `lastMessageId`. Only render when `lastMessageId` matches the newest visible message; otherwise show nothing (or "Summarizing…" if a manual request is in flight).
6. **AutoResponses** must integrate with the reply-draft lifecycle: `_selectResponse` creates/replaces a reply draft with `long` and marks it `AUTO_DRAFT`; the chip whose draft exists and is unedited is `active`; the preview (`AutoResponses-long`) only shows while no draft exists. Focus choreography with the compose form (tab/shift+tab hand-offs) is part of the contract.
7. **Theming**: emit both legacy hex values and origin tokens as in §3; the origin tokens take precedence under `.Theme-light/.Theme-dark`. All AI accents derive from `--ai-gradient` / `--ai-instruct-gradient`; everything else is neutral UI chrome.
8. **Gating**: expose `canActivateAIFeatures / canUseAICompose / canUseAIAgent / canUseAIAutoResponses` flags; when false, every entry point routes to the activation dialog instead of silently hiding (except `showIf` on palette commands).
9. **Knowledge Base** can be implemented as a virtual label backed by a local table of entities (`id, type, name, url, summary, status, errorType, isShared, ownerEmail, updatedAt`) with upload validation exactly as §4.6; the thread list reuses row height 36px and separator 56px.
10. **MCP**: ship the settings dialog and token generator; the `/mcp/link` page can be a standalone light-only route reusing the login OAuth flow and the `McpAuthLayout` grid.
11. **Metrics** names (`ui.ask_ai`, `ui.ai_compose_transform`, `ui.thread_summary_toggle`, `ui.auto_response_hover`, …) are optional but keeping them eases parity debugging.

---

## 8. Open questions

1. `SemanticSearch-answer-sources-header` grouping label text (which groups: emails / calendar / web / knowledge base?) — CSS located (§3.10), the string(s) were not captured.
2. `Dialog-AI-Opt-In` and `AIAgent-close` / `AIPrompt-error` / `AIPrompt-submit-*` are CSS-only in this build; whether any remote-flagged path still mounts them is unknown.
3. Render site of `AITriageContainer`: the component is exported anonymously (page.js:370604) and its mount point in the `MessageBar` / quick-tips strip could not be located by name; `actionLocation` values other than `"bar"` are unknown.
4. The strings "Create a custom MCP", "MCP Server URL", "Upgrade to Pro to create a custom MCP", "Assistant is thinking", "Summarize this thread/document/page" (page.js:391550–403118) belong to a separately bundled chat/agent SDK (jsx-runtime `erc.jsx`, `eop.aF` modal, `mcpApp` parts) — likely Superhuman Go. Out of scope for the mail client surfaces; confirm whether the clone needs it.
5. Exact copy of `FH.privateSection` / `teamSectionUserOnTeam` / `teamSectionUserNotOnTeam` empty-state rows (ids only seen) beyond the strings listed in §6.

---

## Review log

Reviewed 2026-11-23 against `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js`, `web_style.page.css`, `web_38dcdc18d91b0a52a609.sqlite_worker.js` and `index/*` (grep + sed windows only).

### Claims checked (64)

CSS values — all confirmed unless noted: `--ai-gradient` / `--ai-instruct-gradient` / `--ai-conic-gradient` for both theme families (css:100663–100672); `.AIPrompt-border-wrapper` gap 4px, padding `7px 11px 5px 12px`, max-height calc incl. `.isDesktop` (100675/100914/100932); `.AIPrompt-form` gap 8px, max-height 120px, min-height 24px, margins, 11px scrollbar (101185); `.AIPrompt-horizontal-menu` margin `0 -12px -8px -8px` (100260); `-scrollable` gap/padding/mask (100270); `-divider` 1×24 margin `0 18px 8px 8px` (100295); `-fixed` column-gap 10px padding `4px 11px 20px 0` (100332); `.AIPrompt-example` width 292px, padding `8px 19px 8px 12px`, max-height 160/100, shadow (101430–101470); `.AISidebar-header` padding `32px 20px 19px` (45889); `.AISidebar-empty-state-placeholder-item` padding/radius/bg per theme (45602–45660); `.AIAgent-message-question` 12/24, max-width 260px, margin-left auto (43699); `.AIAgent-input-container` 32px high, padding `0 32px 0 11px`, Carbon `#2d2f34` (40896); `.AIAgent-citation.bubble` 14×14 / 9px / padding-top 3px / margin-left 4px / top −1px (44417); `.AIAgent-scroll-indicator` bottom 60px, 32×32, radius 20px, shadow, 200ms (44933); `.AIAgent-container` 350×240, `.active` 400px, `.expandable`, blur, transforms (41779–41858) — correct but incomplete (see gaps); `.AIAgentCard-button` padding/type/bg (44602); `.AIAgent-answer-sources-expand-button` 12px (44446) — `.caps` scope corrected; `.ThreadSummary-button` height 24px, padding `2px 8px`, margin-left −8px, hover `#f2f4fa` (117722); `.ThreadSummary-scroll-bar` max-height 269px (117874); `.AutoResponses` margin/padding/border per theme (111288); `.AutoResponses-short-hover-dropdown` min-width 136px padding `4px 0` (111829); `.AIHomepage-content` max-width 700px padding `24px 16px` (148432); `.AIHomepage-header` 21/32/600, padding-left 28px, margin-bottom 24px (148448–148480); `.AIHomepage-card` padding `12px 28px`, gap 4px, anchor-name (147904); `.AISidebar-conversation-history-item` padding `4px 21px 16px 20px` (45080); `.KnowledgeBaseListItem` 36px, padding, 44px variants (151141); `.ThreadListKnowledgeBaseSeparator` 56px / `.isFirst` 36px (153835); `.McpAuthLayout-content` gap 48px width 456px (16470); `.McpAuthLayout-heading` 35px/600/`#221d2a`/text-wrap pretty (16523); `.McpAuthLayout-spinner` 60×60, 4px, 1000ms (16688); `.AI-setup-status-progress` 28×28, margin −4px, 1200ms (215581); `.AIAgent-title` gradient `96.61deg …` (41896); `.AiTriage-dot` margin `0 4px` (117991).

Shortcuts / commands: `mod+j` → `WRITE_WITH_AI` (page.js:281579, 431394); `mod+shift+j` → `NEW_AI_CONVERSATION` (304478); `ASK_AI` key sets `B8 = ["?","mod+shift+?","mod+?","mod+shift+/"]` and compose subset `B9` (304328–304329); `TOGGLE_SUMMARY` / `COPY_SUMMARY` / `GENERATE_MCP_TOKEN` ids; AI Home `e` / `#` / `enter` / `left` / `escape` / `backspace` and `j,down,n` / `k,up,p` repeaters (354006–354010); `key_combos.txt` contains `mod+j` ×3 and `mod+shift+j` ×3 (the `?` family is not tokenised there).

Strings: "What can I help you with today?" (290771), "Find, write, schedule, or ask anything..." (290775) vs "…anything…" (290283), "New: Ask AI can now read email attachments" (304642), "Describe how to edit the text" / "Write, find, schedule, or ask anything" (308230/308247), "Done thinking" (289038), "Loading sources" (290266), "Example:" / "Hit Shift+Enter to add a new line" (307036/307052), "Skip the search. Just ask AI.", "Next time, just hit I to summarize!" (206641), AI Home tooltips "Mark Done"+`E` / "Remove"+`#` (353586–353610), "Stopped as requested." / "Superhuman AI was unable to finish writing." (`Tp`/`Td`), thinking phrase lists `Tt` / `Tm` (237384/237502), tool status "Thinking harder" / "Checking Knowledge Base" (ui_strings), "Upload files to…" vs "Upload files and links…" switch on `isTeamWebSearchDisabled()` (424968).

Behaviour / data: `AIAgentThinkingText` 600ms interval, dots `tick % 4`, new phrase every 8 ticks never repeating (237400–237412); Ask AI connect timeout 30s / heartbeat 6s / `"Connection lost. Please try again."` (151262, 151340–151346); `KnowledgeBase.MAX_FILE_SIZE_BYTES = 0x3200000` (289590); `agent_sessions` DDL (sql_schema.txt:2, sqlite_worker.js:39863); `ai.tldrSync` body `{threadId, manuallyTriggered, forceProcess}` with metric name `ai.summarize` and draft-id skip (150992); legacy `ai.compose` body fields and `responseType: "stream"` (150774); `ai.composeAgentic` body field list (150916–150975) — matches §5.1; sanitizer URI regexp and `NOSIGNOFF` / `<create-draft>` / `BODY_START` sentinels (132636, 237504); recipient-edit verb list `Ty`; `getStatusMessage` logic; all §5.1 endpoints present in `index/api_endpoints.txt`.

### Corrections made (10)

1. §2.6 Knowledge Base separator titles are "Private Knowledge" / "Team Knowledge" (single "Knowledge Base" for non-team accounts), not "Team Knowledge Base" / "Private Knowledge Base" (`segmentForKnowledgeBase`, page.js:290486).
2. §4.2.3 Empty-state chips are not "chosen at random": `getAIPlaceholders` picks a fixed list by context (See-Your-Week → `lA`; thread list → `lg` while indexing else `lf`; thread → `l_`); randomisation (2 help + 1 context) only for members < 7 days old.
3. §5.4 Session `title` is not "until the agent names it": the sqlite worker sets it to `toSentenceCase(first user message)` when persisting the first event (sqlite_worker.js:60494). Added the `(is_discarded, updated_at)` index and worker queries.
4. §4.6 Header actions are buttons labelled "Add file" / "Add link" (`ThreadListKnowledgeBase-Actions-{attachment|url}-button`); "Add File/Link to Knowledge Base" are command-palette titles. Link button hidden under `isTeamWebSearchDisabled()`.
5. §4.1.5 Detected language is not a request field: `taskLanguage` feeds the local prompt builder that produces `instructions`.
6. §4.5 Jump keys are `mod+up` / `home` / `g g` and `mod+down` / `end` / `shift+g` (not just "likely g g / shift+g").
7. §4.5 Priority/Suggested split made concrete: `getRankedTasks` (2-week window, score ≥ .4 kept, ≥ .7 → Priority) with sort orders and date-group labels.
8. §5.1 Legacy `ai.compose` is not an opaque text stream: OpenAI-style `data: {json}` chunks with `choices`, `[DONE]` terminator, partial-chunk buffering.
9. §3.3 `.AIAgent-answer-sources-expand-button.caps` uppercase applies only under legacy themes; added weight/line-height.
10. §3.3 `.AIAgentCard-button` colours filled in (`#fff` / `#27292d` / `--origin-color-button-primary-content-default`, radius button-small); `.secondary` has no dedicated rule outside inbox-zero; `.AIAgent-container` gained `max-height 80vh`, `bottom/right −2px`, `.show.isCreatingEvent` transform.

### Gaps filled

- Class inventory: of 388 subsystem classes in `index/css_classes.txt`, 102 were not mentioned verbatim; ~45 were already covered by abbreviated `-suffix` notation (AutoResponses sources popover, McpAuthLayout quote/carousel/trusted, KnowledgeBaseDialog link, KnowledgeBaseListItem filetype variants, ThreadListKnowledgeBaseSeparator metadata). The remaining 57 are now documented with styles and role: `AIAgent-close`, `AIHomepage-menu-item-active`, `AIPrompt-error`, `AIPrompt-submit-button/-icon`, `AIPromptInput-container/-textarea/-letter-counter`, `AIPromptPreview(-container)`, `AIPromptText-sparkle`, `Dialog-AI-Activate` + 7 sub-classes, `Dialog-AI-Upgrade` + 10 sub-classes, `Dialog-AI-Job`, `Dialog-AI-Opt-In`, `FeedbackDialogCheckbox(-label/-container)`, `FeedbackDialog-checkbox(-item/-label)`, `KnowledgeBase-list-wrapper`, `KnowledgeBaseListItem-snippet/-hover-tooltip/-spinner-icon`, `KnowledgeBasePane-variable/-key-separator`, `ThreadListKnowledgeBase-Actions`, `ThreadListKnowledgeBaseSeparator-ActionButtonDisabled/-Metadata-Text/-SortedArrow`, `QuickTips-ai-triage(-text)`, `Key-ai-triage-summary`, `SemanticSearch-result-*` (content, question, answer-actions(-wrapper), answer-copy-button, footer, input, suggestion-container), `SemanticSearch-answer-*` (feedback, sources, sources-actions(-wrapper), sources-container(-content), sources-expand-button, sources-header, sources-row), `SemanticSearch-sources-row-citation`, `SemanticSearchCreateEvent(-eventContainer)`.
- New sections: §2.10 / §3.11 / §4.10 AI triage summary (data shape, action mapping, key hints, feedback dialog, regeneration); §3.10 inline Semantic Search result values; §4.2.9 `RUN_IN_ASK_AI` palette hand-off; §4.11 dialog/command id index; `AI_SETTINGS` and `AI_UPGRADE` dialog anatomy + copy; `AI_COMPOSE_FEEDBACK`, `AI_AGENT_FEEDBACK`, `AI_AGENT_CREATE_DRAFT_FEEDBACK` option lists and metrics; Auto Draft "AI Prompt" editor (`AIPromptInput*`) documented as a non-WWAI surface.
- Settings/flags: `ai/companyDescription`, `ai/greeting`, `ai/signoff`, `ASK_AI_FROM_CMD_K`, extra capability methods.
- Strings: ~90 additional UI strings (feedback dialogs, AI settings/upgrade dialogs, KB header buttons and section titles, triage copy, offline tooltips, palette titles).
- Resolved the two remaining in-text "unconfirmed" markers: `.AIHomepage-focus-highlight` transition/`.reordering`/colours (css:148496) and the "Ask Superhuman Go" label (flag `GO_IN_MAIL`, page.js:358997).

### Open questions resolved

Q1 (placeholder mapping), Q2 (language field), Q3 (feedback dialogs), Q4 (`AIAgentCard-button.secondary` / `.caps`), Q5 (Priority split + jump keys), Q6 (separator titles), Q7 (`AI_SETTINGS` body), Q8 (AI triage), Q9 (legacy stream format), Q10 (SemanticSearch layout). Remaining items are listed in §8 (5 entries).
