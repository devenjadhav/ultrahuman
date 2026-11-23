import type { IconProps } from './types'

export function IconAgentsCustomPlant({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M3.75 9.25h12.5v3.5H3.75zM5.598 16.776 4.5 12.75h10.75l-.896 3.943a2 2 0 0 1-1.95 1.557H7.527a2 2 0 0 1-1.93-1.474"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m15.25 12.75-.336 1.5H4.849l-.35-1.5zM10.746 6.369v3h-1.5v-3z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M4.992 1a6 6 0 0 1 5.97 5.42 6 6 0 0 1-6.941-5.34Q4.496 1 4.993 1"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15 1a6 6 0 0 0-5.97 5.42q.474.078.97.08a6 6 0 0 0 5.97-5.42A6 6 0 0 0 15 1"} />
    </svg>
  )
}
