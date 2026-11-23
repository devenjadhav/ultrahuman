import type { IconProps } from './types'

export function IconLegacyLeftChevronLarge({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 8 15"} fill={"none"} width={size ?? "8"} height={size ?? "15"} {...props} aria-hidden="true" focusable="false">
      <path d={"M7 1.5L1 7.5L7 13.5"} stroke={"currentColor"} strokeWidth={"1.5"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
