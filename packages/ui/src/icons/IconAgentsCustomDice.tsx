import type { IconProps } from './types'

export function IconAgentsCustomDice({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M2.75 10c0-3.033 0-4.55.764-5.601.247-.34.545-.638.885-.885C5.45 2.75 6.967 2.75 10 2.75s4.55 0 5.601.764c.34.247.638.545.885.885.764 1.051.764 2.568.764 5.601s0 4.55-.764 5.601c-.247.34-.545.638-.885.885-1.051.764-2.568.764-5.601.764s-4.55 0-5.601-.764a4 4 0 0 1-.885-.885C2.75 14.55 2.75 13.033 2.75 10"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M8 6.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M11.5 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M15 13.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0"} />
    </svg>
  )
}
