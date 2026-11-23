import type { IconProps } from './types'

export function IconAgentsCustomMailbox({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M13.47 2.5a2.75 2.75 0 0 1 2.497 1.598l2.464 5.337.069.15v5.165a2.75 2.75 0 0 1-2.75 2.75H4.25a2.75 2.75 0 0 1-2.75-2.75V9.585l.07-.15 2.463-5.337A2.75 2.75 0 0 1 6.53 2.5z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m6.425 9 1.5 2.5h4.15l1.5-2.5h4.655l.2.435.07.15v5.165a2.75 2.75 0 0 1-2.75 2.75H4.25a2.75 2.75 0 0 1-2.75-2.75V9.585l.07-.15.2-.435z"} />
    </svg>
  )
}
