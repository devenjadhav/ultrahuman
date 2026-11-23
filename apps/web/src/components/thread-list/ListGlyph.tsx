import {
  IconNonOriginMultiselectCheckmarkChecked,
  IconNonOriginMultiselectCheckmarkUnchecked,
  IconLegacyCalendar,
  IconLegacyFlame,
  IconLegacyHamburgerMenu,
  IconLegacyHeaderCompose204740,
  IconLegacyPaperclip,
  IconLegacySearch,
  IconLegacySettings,
  IconLegacyThreadActionsCommand,
  IconLegacyThreadActionsDone,
  IconLegacyThreadActionsMarkUnread,
  IconLegacyThreadActionsRemind,
  IconVideo,
} from '@ultrahuman/ui/icons'

const glyphs = {
  camera: IconVideo,
  clip: IconLegacyPaperclip,
  done: IconLegacyThreadActionsDone,
  snooze: IconLegacyThreadActionsRemind,
  unread: IconLegacyThreadActionsMarkUnread,
  command: IconLegacyThreadActionsCommand,
  calendar: IconLegacyCalendar,
  folders: IconLegacyHamburgerMenu,
  compose: IconLegacyHeaderCompose204740,
  search: IconLegacySearch,
  settings: IconLegacySettings,
  flame: IconLegacyFlame,
} as const
export type IconName = keyof typeof glyphs
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const Glyph = glyphs[name]
  return <Glyph size={size} />
}

export function CheckBox({ checked }: { checked: boolean }) {
  return checked ? (
    <IconNonOriginMultiselectCheckmarkChecked />
  ) : (
    <IconNonOriginMultiselectCheckmarkUnchecked />
  )
}
