import type { IconProps } from './types'

export function IconAgentsCustomGraph({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M12.75 10.572 17 7.483V16H2.5v-5.974L6.662 7h1.176z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M3.75 15.5c-.69 0-1.25-.56-1.25-1.25V3H1v11.25A2.75 2.75 0 0 0 3.75 17H19v-1.5z"} />
    </svg>
  )
}
