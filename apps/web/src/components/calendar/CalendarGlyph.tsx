import {
  IconLegacyMail,
  IconClock,
  IconLegacyCalendar,
  IconLegacyDescription,
  IconLegacyPlus,
  IconLegacyMeetWith,
  IconLegacyLink,
  IconLegacySettings,
  IconLegacyRightChevronLarge,
  IconLegacyLeftChevronLarge,
} from '@ultrahuman/ui/icons'
const glyphs = {
  mail: IconLegacyMail,
  snooze: IconClock,
  calendar: IconLegacyCalendar,
  description: IconLegacyDescription,
  plus: IconLegacyPlus,
  meetWith: IconLegacyMeetWith,
  link: IconLegacyLink,
  settings: IconLegacySettings,
}
export function Icon({ name }: { name: keyof typeof glyphs }) {
  const Glyph = glyphs[name]
  return <Glyph size={16} className="CalendarGlyph" />
}
export function Chevron({ right = false }: { right?: boolean }) {
  return right ? (
    <IconLegacyRightChevronLarge />
  ) : (
    <IconLegacyLeftChevronLarge />
  )
}
