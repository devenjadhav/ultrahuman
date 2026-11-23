import type { IconProps } from './types'

export function IconLegacyEmailApp({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 14 12"} fill={"none"} width={size ?? "14"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <rect x={"0.55"} y={"0.55"} width={"12.9"} height={"9.9"} rx={"0.65"} stroke={"currentColor"} strokeWidth={"1.1"} />
      <path d={"M1 1L7 6L13 1"} stroke={"currentColor"} />
    </svg>
  )
}
