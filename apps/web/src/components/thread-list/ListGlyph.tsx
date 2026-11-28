import { memo } from 'react'
import {
  IconNonOriginMultiselectCheckmarkChecked,
  IconNonOriginMultiselectCheckmarkUnchecked,
  IconLegacyCalendar,
  IconLegacyFlame,
  IconLegacyHamburgerMenu,
  IconLegacyPaperclip,
  IconLegacySettings,
  IconLegacyThreadActionsDone,
  IconVideo,
} from '@ultrahuman/ui/icons'

const glyphs = {
  camera: IconVideo,
  clip: IconLegacyPaperclip,
  done: IconLegacyThreadActionsDone,
  calendar: IconLegacyCalendar,
  folders: IconLegacyHamburgerMenu,
  settings: IconLegacySettings,
  flame: IconLegacyFlame,
} as const
export type IconName = keyof typeof glyphs
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const Glyph = glyphs[name]
  return <Glyph size={size} />
}

export const CheckBox = memo(function CheckBox({ checked }: { checked: boolean }) {
  return checked ? (
    <IconNonOriginMultiselectCheckmarkChecked />
  ) : (
    <IconNonOriginMultiselectCheckmarkUnchecked />
  )
})
