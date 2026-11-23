import type { IconProps } from './types'

export function IconLegacyHamburgerMenu({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 12"} fill={"none"} width={size ?? "16"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path d={"M0.5 0.5H15.5M0.5 6H15.5M0.5 11.5H15.5"} stroke={"currentColor"} strokeLinecap={"round"} />
    </svg>
  )
}
