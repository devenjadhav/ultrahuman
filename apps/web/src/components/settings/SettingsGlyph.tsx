import {
  IconLogoMailHorizontalColorPrimaryLight,
  IconMoon,
  IconEnvelope,
  IconGear,
  IconLaptopGear,
  IconLegacySuperhuman,
  IconSparkles,
  IconSun,
} from '@ultrahuman/ui/icons'

const glyphs = {
  superhuman: IconEnvelope,
  sparkles: IconSparkles,
  gear: IconGear,
  auto: IconLaptopGear,
  light: IconSun,
  dark: IconMoon,
  classic: IconLegacySuperhuman,
} as const
export type IconName = keyof typeof glyphs
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const Glyph = glyphs[name]
  return <Glyph size={size} />
}

export function MailWordmark() {
  return (
    <span role="img" aria-label="Superhuman Mail">
      <IconLogoMailHorizontalColorPrimaryLight
        className="LogIn-brand"
        width={208}
        height={32}
      />
    </span>
  )
}
