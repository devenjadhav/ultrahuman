import type { IconProps } from './types'

export function IconAgentsCustomMagnify({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m17.044 19-1.299.75-3.176-5.5 1.3-.75z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17.25 8.25a7.25 7.25 0 1 1-14.5 0 7.25 7.25 0 0 1 14.5 0"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10 2.5a5.75 5.75 0 0 1 5.75 5.75h-1.5A4.25 4.25 0 0 0 10 4z"} />
    </svg>
  )
}
