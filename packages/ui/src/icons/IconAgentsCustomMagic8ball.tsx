import type { IconProps } from './types'

export function IconAgentsCustomMagic8ball({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.5 10a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11 8a1 1 0 1 0-2 0 1 1 0 0 0 2 0m1.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11.25 11.75a1.25 1.25 0 1 0-2.5 0 1.25 1.25 0 0 0 2.5 0m1.5 0a2.75 2.75 0 1 1-5.5 0 2.75 2.75 0 0 1 5.5 0"} />
    </svg>
  )
}
