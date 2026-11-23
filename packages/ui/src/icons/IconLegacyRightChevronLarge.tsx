import type { IconProps } from './types'

export function IconLegacyRightChevronLarge({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 8 15"} fill={"none"} width={size ?? "8"} height={size ?? "15"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1 13.5L7 7.5L1 1.5"} stroke={"currentColor"} strokeWidth={"1.5"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
