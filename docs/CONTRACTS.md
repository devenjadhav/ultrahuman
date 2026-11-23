# Mail contracts

## Reconciliation checklist

| Consumer | Handoff request |
| --- | --- |
| Renderer data | Page unread count and completeness, provider search, cancellable queue, bulk selection |
| Commands | Account preferences, selection cutoff and viewport, snooze condition, archived reminders, scheduling, provider label creation result, move semantics and undo |
| Thread list | Ordered participants, relevant dates, attachments and invites, draft/reminder status, count estimates, split assignment, large selections and bulk history |
| Reader | Per-thread detail status, trusted image senders, unsubscribe and mute |
| Compose | Draft reminder persistence, conditional delivery, durable cancellation, attachment upload |
| Search | Account history, partial reasons, merged results and matched runs |
| Sync | Reply wake, failed wake, retry deduplication, message size, streaming uploads, checkpoint recovery and safe draft lookup |
| Core | Spec 09 dates and spec 06 shortcut display |
| UI, desktop and mail-render | Shared host integration, bounded bodies and unsubscribe header propagation |

See apps/server/API.md for the wire protocol.
