# Contacts sidebar and people UI

Import from `src/components/contacts` to load the components and their stylesheet. The production shell supplies Origin tokens, the active theme, SuperMailSans, and the responsive root rem scale. The preview loads its own copies.

## Run and verify

From the workspace root, run with Node 22.

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
```

Open `/contacts-preview.html`. Select a profile or type in the picker. The preview has five personas, light and dark themes, and a rail collapse control. Its in-memory transport feeds the real renderer hooks so participant queries can return realistic mail without extending the shared fake. All contact history, addresses, and social links are fixtures. The preview portrait comes from the Matplotlib sample collection. [Grace Hopper photograph](https://github.com/matplotlib/matplotlib/blob/main/lib/matplotlib/mpl-data/sample_data/grace_hopper.jpg)

## Reading pane and compose integration

| Export | Contract |
| --- | --- |
| `ContactPane` | Pass `email` and provider `accountId` under the renderer's `DataContext`. Optional `collapsed` unmounts the rail. The component sets the mailbox context internally, resolves the router account index, and excludes the open thread and the account's own address/aliases from recent mail as appropriate. |
| `ContactIntent` | Optional `onIntent({type, email, accountId})` overrides the action. By default compose-to creates a new addressed draft through the modifier manager and navigates to it. Instant Intro and Edit Profile emit a window CustomEvent named `ultrahuman:contact-intent` with that detail and types `instant-intro` and `edit-profile`. The shell/command owner handles these intents. The preview reports the action locally. |
| `useContactProfile(email, accountId?)` | Returns `contact`, `recentThreads`, `threadCount`, `lastInteractionAt`, `loading`, `mailLoading`, `error`, and `query`. Omitting the account uses `AccountContext`. An unknown address can still have mail. The contact lookup caches an exact case-insensitive match or miss for 60 seconds per mailbox. Changing contact cancels its request. The thread count is the search result estimate. Sent/received counts come from Contact. |
| `ContactName` | Pass `email`, optional `name`, `isMe`, `likelyNonPerson`, `format`, or `expanded`. Use `messageSender` in the reading pane for the reactive `preferences.showSenderFullNames` setting. Format takes precedence. Options include `shortenEmail`, `exact`, `rawName/useRawName`, `handleUnknown`, `isExternal`, `tooltipDetail`, `disableTooltips`, and `showHover`. Set `onShowContact(email)` to update the host rail after hover intent or focus. Callers determine identity from account aliases. |
| `ContactPicker` | Under both renderer providers, pass `onSelect(person)`. Supports `hasAddButton`, `allowRawEmail`, `allowDomains`, and optional `emptyState`. Domain selections have the domain as name, empty email and `noAvatar`. Arrows wrap, Enter or Tab commits, Escape clears, and Space commits a raw address. |
| `ContactSelectorItem` | Reusable option in a table-layout listbox. Pass `contact` with email, optional name, avatarUrl, alias detail or noAvatar. Pass `query`, `selected`, `disabled`, `showAvatars`, `id`, `onHighlight`, and `onSelect(contact)` as needed. The original typed contact is returned. Compose owns the recipient field, listbox and keyboard handling. |
| `ContactPaneView` | Presentation component for hosts that already have a profile. Accepts the Contact, recent thread summaries, optional last interaction, loading/error state, `isMe`, `currentThread`, callbacks for thread and search navigation, and optional intent override. Key by contact identity to reset disclosure state. Optional profile enrichment fields are bio, aliases, website, and IANA timeZone. |

The connected pane calls `useSearch` inside a subtree keyed by mailbox and email. This prevents a previous person's debounced results flashing on hover. The standalone profile hook uses the same underlying search list via `useList` so explicit mailbox selection also works outside that account's context. Both read up to five cached summaries and skip fetching message bodies.

## Avatar swap

The branch's UI package is a placeholder. The local Avatar follows the sibling UI kit's public props, color names, single initial, localStorage override key, image preload, silhouette, and Origin badge icons. Pane avatars use the 56px silhouette fallback. Picker avatars use 20px initials. Pass photos as `src`. After merging the UI kit, switch both callers and the barrel export to the shared Avatar, remove the local Avatar/Avatar CSS and its badge-only icons, and load the kit's global styles. Keep the pane's social/mail/copy icons. The local member badge uses a native title until the kit supplies its anchored tooltip.

## Fidelity and integration decisions

- Specs 01 and 02 supply rail width, gutter scale, fonts, and theme variables. Spec 12 §§3–4 supplies the fixed name, scrolling body, compact contact-only branch, location truncation, copy affordance, bio and alias disclosure, hover timestamps, Mail cap, social ordering, and popular-domain exclusions. The screenshot preview uses copies of the kit's regular and bold fonts.
- Specs 03, 04 and 12 supply participant text, sender formats and hover behavior. Sender full names default off. The data layer currently omits this boolean in its TypeScript preference interface. Settings can add the optional field to the existing persisted store when integrated.
- Spec 05 §3.6 and spec 12 §§4.12–13 supply selector cells, selected background, keyboard controls, alias detail and accent-insensitive highlighting. The preview supports browser links and a native host can provide `NativeApi.openExternal(url)`.
- The requested Instant Intro entry dispatches an intent. The compose and command components own the BCC cycle and shortcut. Spec 12 locates that command in compose. It specifies no VIP/split button in ContactPane. CRM, referral and team actions depend on entitlement and provider data outside the personal mailbox contract.
- The current service returns flat title/company/count fields. Their grouping and the Instant Intro placement are implementation decisions. The reference client receives general insight sections. The rail omits Mail for empty searches. The production host owns mounting and hiding the rail.

## Requested server contracts

1. Add `GET /api/:account/contacts/:email` with independent URI encoding of account and address, exact case-insensitive lookup, and 404 on unknown contact. Return `{contact: Contact, insights: {bio?, aliases?: string[], timeZone?: string, links?: {title,url,icon?}[], sections?: {heading:{title,url?},data?: {title,titleValue?,timestamp?,url?}[]}[]}, updatedAt: UnixMillis}`. Include authoritative lastInteractionAt, sentCount and receivedCount on Contact. Preserve absent fields. The current ranked substring endpoint caps results at 50 and cannot guarantee an exact lookup or profile enrichment.
2. Add `GET /api/:account/contacts/:email/threads?limit=5&cursor=…`. Return the existing ListPage shape with thread summaries, totalEstimate and nextCursor. Match normalized sender, To, CC and BCC addresses across messages, exclude draft-only threads, deduplicate by thread ID, and sort by lastMessageAt descending with ID as a stable tie-break. Today the renderer uses `from:address OR to:address`. Results depend on the service search index.
3. Contacts with a provider photo should return a usable avatarUrl or a local cached photo URL. The client keeps its fallback during loading or on failure.

Validation covers the renderer workspace typecheck and Vitest suite, and a Chrome smoke test of all five profiles in both themes, picker selection, the intro intent, collapse/expand and thread navigation. Live Gmail and Electron integration still need host validation. No server, shared types, renderer data, application entrypoint or dependency changes were required.
