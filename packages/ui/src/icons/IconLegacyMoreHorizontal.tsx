import type { IconProps } from './types'

export function IconLegacyMoreHorizontal({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"2.1"} cy={"8"} r={"1.6"} fill={"currentColor"} />
      <circle cx={"8"} cy={"8"} r={"1.6"} fill={"currentColor"} />
      <circle cx={"13.9"} cy={"8"} r={"1.6"} fill={"currentColor"} />
    </svg>
  )
}
