import type { IconProps } from './types'

export function IconChartPie({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 1.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17m.75 8.81-5.14 5.14a7 7 0 1 0 5.14-12.41zm-6.201-4.7A6.97 6.97 0 0 0 3 10c0 1.663.58 3.189 1.549 4.39L8.939 10zM9.25 3.04a6.97 6.97 0 0 0-3.64 1.509l3.64 3.64z"} />
    </svg>
  )
}
