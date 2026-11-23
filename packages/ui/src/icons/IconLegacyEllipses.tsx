import type { IconProps } from './types'

export function IconLegacyEllipses({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 15 4"} width={size ?? "15"} height={size ?? "4"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"}>
        <circle cx={"1.5"} cy={"2"} r={"1.5"} />
        <circle cx={"7.5"} cy={"2"} r={"1.5"} />
        <circle cx={"13.5"} cy={"2"} r={"1.5"} />
      </g>
    </svg>
  )
}
