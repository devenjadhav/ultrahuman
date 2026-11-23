import type { IconProps } from './types'

export function IconAgentsCustomBuilding({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M2.5 4.25A2.75 2.75 0 0 1 5.25 1.5h6A2.75 2.75 0 0 1 14 4.25V17H2.5z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M20 18.5H0V17h14V6h1.25a2.25 2.25 0 0 1 2.25 2.25V17H20z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M6.5 13a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 13a1 1 0 1 1 0 2 1 1 0 0 1 0-2M6.5 9a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 9a1 1 0 1 1 0 2 1 1 0 0 1 0-2M6.5 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2"} />
    </svg>
  )
}
