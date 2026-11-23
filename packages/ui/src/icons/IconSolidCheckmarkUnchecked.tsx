import type { IconProps } from './types'

export function IconSolidCheckmarkUnchecked({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14 14"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <rect height={"13"} rx={"1.5"} stroke={"currentColor"} strokeOpacity={".25"} width={"13"} x={".5"} y={".5"} />
    </svg>
  )
}
