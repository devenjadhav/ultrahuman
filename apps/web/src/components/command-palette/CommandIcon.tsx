import {
  IconArrowsReplyAll,
  IconArrowsSplit,
  IconCalendar,
  IconCheck,
  IconClock,
  IconClockSnooze,
  IconEnvelope,
  IconFolder,
  IconGear,
  IconKeyboard,
  IconLegacyThreadActionsCommand,
  IconPencil,
  IconSearch,
  IconSliders,
  IconStar,
  IconTag,
  IconTrash,
  IconWarning,
} from '@ultrahuman/ui/icons'

const icons: Record<string, typeof IconCheck> = {
  MARK_DONE: IconCheck,
  MARK_NOT_DONE: IconCheck,
  MARK_UNREAD: IconEnvelope,
  SEND: IconEnvelope,
  REPLY_ALL: IconArrowsReplyAll,
  MARK_SPAM: IconWarning,
  FILTER: IconSliders,
  SNOOZE: IconClockSnooze,
  REMIND_ME_DRAFT: IconClock,
  SEND_LATER: IconClock,
  LABEL: IconTag,
  MOVE: IconFolder,
  COMPOSE: IconPencil,
  SHORTCUTS_HELP: IconKeyboard,
  SEARCH: IconSearch,
  STAR: IconStar,
  TRASH: IconTrash,
  JUMP_TO_DATE: IconCalendar,
}
export function CommandIcon({ id }: { id: string }) {
  const Icon =
    icons[id] ??
    (id.startsWith('GO_TO_') || id.startsWith('label:')
      ? IconFolder
      : id.includes('CALENDAR')
        ? IconCalendar
        : id.includes('SETTINGS')
          ? IconGear
          : id.includes('SPLIT')
            ? IconArrowsSplit
            : IconLegacyThreadActionsCommand)
  return <Icon />
}
