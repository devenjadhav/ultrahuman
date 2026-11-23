import type { IconProps } from './types'

export function IconAgentsCustomCalendar({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <rect width={"16"} height={"14.5"} x={"2"} y={"3.5"} fill={"var(--origin-color-icon-agent-default)"} rx={"2.75"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17.988 8a10.5 10.5 0 0 1-10.23 9.997L7.5 18H4.75A2.75 2.75 0 0 1 2 15.25V8zM6.996 6.5h-1.5V2h1.5zM14.496 6.5h-1.5V2h1.5z"} />
    </svg>
  )
}
