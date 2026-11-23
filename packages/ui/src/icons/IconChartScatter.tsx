import type { IconProps } from './types'

export function IconChartScatter({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M2.5 14.25c0 .69.56 1.25 1.25 1.25H19V17H3.75A2.75 2.75 0 0 1 1 14.25V3h1.5z"} />
      <path fill={"currentColor"} d={"M16.25 11a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M5.75 10a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M11.25 9a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M14.75 5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M7.75 4.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
    </svg>
  )
}
