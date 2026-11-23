import type { IconProps } from './types'

export function IconLegacyWarningCircle({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14.334 14.334"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M7.167 3.418v4.666m0 2.667h.007m6.66-3.666a6.667 6.667 0 1 1-13.333 0 6.667 6.667 0 0 1 13.333 0z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
