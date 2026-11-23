import type { IconProps } from './types'

export function IconLegacyActionBack({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M8.75 1L1.75 8.00011M1.75 8.00011L8.75 15M1.75 8.00011L14.25 8"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
