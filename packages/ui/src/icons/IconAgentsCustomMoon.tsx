import type { IconProps } from './types'

export function IconAgentsCustomMoon({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M9.233 2.201A7 7 0 0 0 16 11c.623 0 1.227-.08 1.8-.232l.917.917a8.5 8.5 0 1 1-10.4-10.401z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.5 2A2.5 2.5 0 0 0 18 4.5v1A2.5 2.5 0 0 0 15.5 8h-1A2.5 2.5 0 0 0 12 5.5v-1A2.5 2.5 0 0 0 14.5 2z"} />
    </svg>
  )
}
