import type { IconProps } from './types'

export function IconAppsLinkedin({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15.633 15.633h-2.37V11.92c0-.885-.017-2.025-1.234-2.025-1.235 0-1.424.965-1.424 1.96v3.778h-2.37V7.998h2.276V9.04h.031a2.5 2.5 0 0 1 2.246-1.233c2.403 0 2.846 1.58 2.846 3.637zM5.56 6.954a1.377 1.377 0 1 1 0-2.753 1.377 1.377 0 0 1 0 2.753m1.185 8.68H4.372V7.997h2.373zM16.815 2H3.18A1.167 1.167 0 0 0 2 3.154v13.691A1.17 1.17 0 0 0 3.18 18h13.635A1.17 1.17 0 0 0 18 16.845V3.153A1.17 1.17 0 0 0 16.815 2"} />
    </svg>
  )
}
