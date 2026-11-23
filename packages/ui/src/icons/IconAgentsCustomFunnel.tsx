import type { IconProps } from './types'

export function IconAgentsCustomFunnel({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M19.813 3.746 12.5 12.033v4.217a2.25 2.25 0 0 1-2.25 2.25h-.5a2.25 2.25 0 0 1-2.25-2.25v-4.217L.188 3.746.75 2.5h18.5z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m15.415 6.5-4.41 4.963v4.787a.75.75 0 0 1-.75.75h-.5a.75.75 0 0 1-.75-.75v-4.787L4.594 6.5z"} />
    </svg>
  )
}
