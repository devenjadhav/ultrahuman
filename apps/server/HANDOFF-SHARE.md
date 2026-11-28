# Wiring the Share draft toggle

Both calls commit synchronously to the local account's SQLite database. Use the existing account-scoped HTTP client. The owner is the connected local mailbox. Participant addresses are a local ACL record. There is no invitation delivery, remote team service or guest viewer in this implementation.

## Share

POST `/api/:account/drafts/share` with JSON such as

```json
{
  "path": "users/acct/threads/draft%3Acompose-1/messages/compose-1",
  "name": "Ada",
  "add": [{"email": "sam@example.org", "name": "Sam"}]
}
```

Build the path from `Account.id`, `draft.threadId ?? ('draft:' + draft.id)`, and `Draft.id`, URL-encoding each ID separately. The final segment is the local compose ID, including the `gmail:` prefix on imported drafts. Use the sharer's display name for `name`. Participant names are optional. An empty `add` is valid. Duplicate emails count once, case-insensitively.

A successful share returns HTTP 200. An example response is

```json
{
  "link": "http://127.0.0.1:5173/teams/acct/containers/cont_8f66302d-96ab-4cb0-a841-74ac1073138d",
  "container": {
    "draftId": "compose-1",
    "name": "Ada",
    "status": "team-shared",
    "participants": [{"email": "sam@example.org", "name": "Sam"}],
    "link": "http://127.0.0.1:5173/teams/acct/containers/cont_8f66302d-96ab-4cb0-a841-74ac1073138d",
    "sharedAt": 1795800000000
  }
}
```

The renderer URL uses the local account as the team namespace. It identifies this share and confers no access outside the installation. Opening it as a shared-conversation page requires a renderer route. Re-sharing after revocation creates a fresh container ID.

## Unshare

POST `/api/:account/drafts/unshare` with

```json
{"path":"users/acct/threads/draft%3Acompose-1/messages/compose-1"}
```

Success returns HTTP 200, including when this draft is already private.

```json
{"link":null,"container":{"draftId":"compose-1","status":"private","participants":[],"link":null,"sharedAt":null}}
```

Malformed paths and invalid participants return 400. A missing account, missing draft, or mismatched owner or thread returns 404. A share against an already-shared conversation returns 409 with `{"error":"Conversation is already shared"}`. Refresh current state after a conflict.

## Compose integration

- Add two builders beside `endpoints.drafts` in `apps/web/src/data/api/endpoints.ts`. Use `box.api.post<DraftShareResponse>(path, body)` for each mutation. The runtime already handles the resulting `threads.changed` event.
- Persist a new draft before toggling. The save acknowledgement suffices because the local draft projection is available before provider replay finishes. If the provider assigns a thread ID between the read and the click, reload the compose record after a 404 and rebuild its path.
- On open or reload, read `thread.meta.draftShares?.find(s => s.draftId === draft.id)`. Missing entries in older projections default to private. The existing boolean `thread.meta.sharedDraft` marks a conversation containing a shared draft.
- Wire `ComposeForm-share-draft-button` and the private-state ⌘S shortcut to the same action. For a first share, collect participants in the share dialog. After success, apply the returned container and show “Draft and conversation shared.” Spec 05 reserves “Draft shared.” for adding a draft to a conversation that is already shared. This local service supports one active draft share per conversation and returns 409 for a second share.
- For a draft-only conversation, confirm “Stop sharing this draft & conversation?” with “Added participants will lose access to the shared draft and any comments. Future messages will not be shared.” The actions are “Stop sharing” and “Cancel”. On successful unshare, show “Stopped sharing draft.”
- Both writes publish the existing invalidation after commit, for example `{"type":"threads.changed","accountId":"acct","threadIds":["draft:compose-1"]}`. Refresh the indicated thread and visible lists. On reconnect, reload the projection. A provider-assigned thread retains the share under the same local draft ID.
