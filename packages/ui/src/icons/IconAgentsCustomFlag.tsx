import type { IconProps } from './types'

export function IconAgentsCustomFlag({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m18.265 3.78-4.47 4.47 4.47 4.47-.53 1.28h-16V2.5h16z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M1.735 2.5h1.5v16h-1.5z"} />
    </svg>
  )
}
