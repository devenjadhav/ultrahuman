import type { IconProps } from './types'

export function IconLegacyActionDownArrow({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14 14"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} d={"M.5 7 7 13.5m0 0L13.5 7M7 13.5V.5"} />
    </svg>
  )
}
