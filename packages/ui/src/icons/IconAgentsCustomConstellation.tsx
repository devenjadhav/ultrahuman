import type { IconProps } from './types'

export function IconAgentsCustomConstellation({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M16.25 3v8.3l-5.768 6.043-.431-.12-8.496-2.347 6.463-6.454 6.732 1.625V3zM4.438 14.116l5.579 1.541 4.04-4.233-5.575-1.347z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.258 14.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4M3 12.498a2 2 0 1 1 0 4 2 2 0 0 1 0-4M15.508 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4M8.258 7.25a2 2 0 1 1 0 4 2 2 0 0 1 0-4M15.508 1a2 2 0 1 1 0 4 2 2 0 0 1 0-4"} />
    </svg>
  )
}
