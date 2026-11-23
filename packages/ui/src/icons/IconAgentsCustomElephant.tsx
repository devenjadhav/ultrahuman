import type { IconProps } from './types'

export function IconAgentsCustomElephant({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M4.5 1.75A4.25 4.25 0 0 1 8.75 6v1a4.25 4.25 0 0 1-8.5 0V6A4.25 4.25 0 0 1 4.5 1.75M15.5 1.75A4.25 4.25 0 0 1 19.75 6v1a4.25 4.25 0 0 1-8.5 0V6a4.25 4.25 0 0 1 4.25-4.25"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10.75 1.75A4.75 4.75 0 0 1 15.5 6.5V9a4.75 4.75 0 0 1-3.99 4.688 1.752 1.752 0 0 0 3.455.163l.122-.601h2.481l-.105.843a4.75 4.75 0 0 1-9.461-.51A4.75 4.75 0 0 1 4.5 9V6.5a4.75 4.75 0 0 1 4.75-4.75z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M9 8.25a1 1 0 1 1-2 0 1 1 0 0 1 2 0M13 8.25a1 1 0 1 1-2 0 1 1 0 0 1 2 0"} />
    </svg>
  )
}
