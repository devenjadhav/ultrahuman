import type { IconProps } from './types'

export function IconAgentsCustomBook({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17 14.5h-1.5a1.5 1.5 0 0 0 0 3H17V19H5.25A2.25 2.25 0 0 1 3 16.75V3.25A2.25 2.25 0 0 1 5.25 1H17z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.5 14.5a1.5 1.5 0 0 0 0 3H17V19H5.25a2.25 2.25 0 0 1 0-4.5zM13.5 9.5H7V8h6.5zM13.5 6.5H7V5h6.5z"} />
    </svg>
  )
}
