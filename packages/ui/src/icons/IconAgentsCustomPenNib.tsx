import type { IconProps } from './types'

export function IconAgentsCustomPenNib({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m13.39 1 4.498 7.118c.178.28.141.637-.09.881-2.106 2.221-4.617 5.56-4.866 9.298l-.048.703h-2.058V7h-1.61l-.017 12H7.116l-.048-.703c-.25-3.738-2.76-7.077-4.866-9.298a.714.714 0 0 1-.09-.88L6.61 1z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M17 1v1.5H3V1z"} />
    </svg>
  )
}
