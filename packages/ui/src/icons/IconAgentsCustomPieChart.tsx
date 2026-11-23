import type { IconProps } from './types'

export function IconAgentsCustomPieChart({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <circle cx={"10"} cy={"10"} r={"8.5"} fill={"var(--origin-color-icon-agent-secondary)"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m10 10-6.01 6.01A8.5 8.5 0 0 1 10 1.5z"} />
    </svg>
  )
}
