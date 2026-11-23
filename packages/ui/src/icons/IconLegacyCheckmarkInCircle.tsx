import type { IconProps } from './types'

export function IconLegacyCheckmarkInCircle({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M5.4 7.9642L7.22552 9.7902L10.8155 6.2002"} stroke={"currentColor"} />
      <circle cx={"8"} cy={"8"} r={"5.5"} stroke={"currentColor"} />
    </svg>
  )
}
