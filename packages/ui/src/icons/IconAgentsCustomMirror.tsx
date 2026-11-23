import type { IconProps } from './types'

export function IconAgentsCustomMirror({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M16.5 7.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m12.78 6.28-4.5 4.501-1.06-1.06 4.5-4.501zM9.53 5.28 7.28 7.53 6.22 6.47l2.25-2.25z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M3.5 7.5a6.5 6.5 0 0 0 13 0H18a8 8 0 0 1-16 0z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.75 15.25v3h-1.5v-3z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M12.5 17.5V19h-5v-1.5zM19 6.75v1.5h-3.5v-1.5zM5 6.75v1.5H1v-1.5z"} />
    </svg>
  )
}
