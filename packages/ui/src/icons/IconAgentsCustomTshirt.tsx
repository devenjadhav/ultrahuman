import type { IconProps } from './types'

export function IconAgentsCustomTshirt({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M13.75 2a4.75 4.75 0 0 1 4.75 4.75v4.75H15V18H5v-6.5H1.5V6.75A4.75 4.75 0 0 1 6.25 2z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M5 11.5H1.5V6.75A4.75 4.75 0 0 1 5 2.167zM15 2.167a4.75 4.75 0 0 1 3.5 4.583v4.75H15zM11.75 3.5a2 2 0 1 1-4 0V2h4z"} />
    </svg>
  )
}
