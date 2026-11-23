import type { IconProps } from './types'

export function IconAgentsCustomLink({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M9.25 11.3a2 2 0 0 0 2.732-.733l2-3.464a2 2 0 1 0-3.464-2l-2 3.464A2 2 0 0 0 9.25 11.3m-1.5 2.598a5 5 0 0 1-1.83-6.83l2-3.465a5 5 0 0 1 8.66 5l-2 3.464a5 5 0 0 1-6.83 1.83"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M6.75 15.63a2 2 0 0 0 2.732-.732l2-3.465a2 2 0 1 0-3.464-2l-2 3.465a2 2 0 0 0 .732 2.732m-1.5 2.598a5 5 0 0 1-1.83-6.83l2-3.465a5 5 0 1 1 8.66 5l-2 3.465a5 5 0 0 1-6.83 1.83"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M7.75 13.898a5 5 0 0 1-1.83-6.83l2.125-3.681 2.598 1.5-2.125 3.68A2 2 0 0 0 9.25 11.3z"} />
    </svg>
  )
}
