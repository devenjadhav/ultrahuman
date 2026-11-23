import type { IconProps } from './types'

export function IconLegacyUpChevronRounded({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 6"} fill={"none"} width={size ?? "10"} height={size ?? "6"} {...props} aria-hidden="true" focusable="false">
      <path d={"M9 5L5 1L1 5"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
