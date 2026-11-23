import {
  IconAppsLinkedin,
  IconAppsX,
  IconCopy,
  IconEnvelope,
  IconGlobe,
} from '@ultrahuman/ui/icons'

const glyphs = {
  Envelope: IconEnvelope,
  Copy: IconCopy,
  Globe: IconGlobe,
  AppsX: IconAppsX,
  AppsLinkedin: IconAppsLinkedin,
} as const
export type IconName = keyof typeof glyphs
export function Icon({
  name,
  size = name === 'Copy' ? 14 : 16,
}: {
  name: IconName
  size?: number
}) {
  const Glyph = glyphs[name]
  return <Glyph size={size} />
}
