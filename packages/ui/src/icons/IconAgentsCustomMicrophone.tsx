import type { IconProps } from './types'

export function IconAgentsCustomMicrophone({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M14.5 11.5a4.5 4.5 0 1 1-9 0v-6a4.5 4.5 0 1 1 9 0z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M9 9.5V11H5.5V9.5zM9 6.25v1.5H5.5v-1.5zM14.5 6.25v1.5H11v-1.5zM14.5 9.5V11H11V9.5z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M2.5 11.5v-2H4v2a6 6 0 0 0 12 0v-2h1.5v2a7.5 7.5 0 0 1-15 0"} />
    </svg>
  )
}
