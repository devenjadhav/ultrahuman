import type { IconProps } from './types'

export function IconChartTimeline({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M9.5 18.5H8V16H5.25A2.25 2.25 0 0 1 3 13.75v-.5A2.25 2.25 0 0 1 5.25 11H8V9H3.25A2.25 2.25 0 0 1 1 6.75v-.5A2.25 2.25 0 0 1 3.25 4H8V1.5h1.5zm-4.25-6a.75.75 0 0 0-.75.75v.5c0 .414.336.75.75.75H8v-2zm-2-7a.75.75 0 0 0-.75.75v.5c0 .414.336.75.75.75H8v-2zM16.75 11A2.25 2.25 0 0 1 19 13.25v.5A2.25 2.25 0 0 1 16.75 16H11v-1.5h5.75a.75.75 0 0 0 .75-.75v-.5a.75.75 0 0 0-.75-.75H11V11zM14.75 4A2.25 2.25 0 0 1 17 6.25v.5A2.25 2.25 0 0 1 14.75 9H11V7.5h3.75a.75.75 0 0 0 .75-.75v-.5a.75.75 0 0 0-.75-.75H11V4z"} />
    </svg>
  )
}
