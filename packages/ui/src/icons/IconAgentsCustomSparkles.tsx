import type { IconProps } from './types'

export function IconAgentsCustomSparkles({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M4.5 13A2.5 2.5 0 0 0 7 15.5v1A2.5 2.5 0 0 0 4.5 19h-1A2.5 2.5 0 0 0 1 16.5v-1A2.5 2.5 0 0 0 3.5 13z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M11.75 1A7.25 7.25 0 0 0 19 8.25v1.5A7.25 7.25 0 0 0 11.75 17h-1.5A7.25 7.25 0 0 0 3 9.75v-1.5A7.25 7.25 0 0 0 10.25 1z"} />
    </svg>
  )
}
