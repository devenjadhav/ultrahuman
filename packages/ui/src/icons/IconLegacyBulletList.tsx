import type { IconProps } from './types'

export function IconLegacyBulletList({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 18 14"} fill={"currentColor"} width={size ?? "18"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"} fillRule={"evenodd"}>
        <rect width={"14"} height={"2"} x={"4"} />
        <rect width={"14"} height={"2"} x={"4"} y={"6"} />
        <rect width={"14"} height={"2"} x={"4"} y={"12"} />
        <circle cx={"1"} cy={"1"} r={"1"} />
        <circle cx={"1"} cy={"7"} r={"1"} />
        <circle cx={"1"} cy={"13"} r={"1"} />
      </g>
    </svg>
  )
}
