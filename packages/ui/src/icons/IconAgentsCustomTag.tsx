import type { IconProps } from './types'

export function IconAgentsCustomTag({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M13 3.5c.73 0 1.429.29 1.944.806l3.75 3.75a2.75 2.75 0 0 1 0 3.888l-3.75 3.75A2.75 2.75 0 0 1 13 16.5H3.25A2.75 2.75 0 0 1 .5 13.75v-7.5A2.75 2.75 0 0 1 3.25 3.5z"} />
      <circle cx={"13.25"} cy={"10"} r={"2.25"} fill={"var(--origin-color-icon-agent-default)"} />
    </svg>
  )
}
