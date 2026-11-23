import type { IconProps } from './types'

export function IconAgentsCustomGraduationCap({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M20 6.892V15h-1.5V8.75l-2 1.25v3.5c0 1.372-.852 2.516-2.024 3.28C13.296 17.55 11.712 18 10 18s-3.296-.45-4.476-1.22C4.352 16.016 3.5 14.872 3.5 13.5v-3.402L0 8.078V6.921L9.393 1.5h1.267z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M20 8.075V6.892L10.66 1.5H9.393L0 6.922v1.155L9.393 13.5h1.267z"} />
    </svg>
  )
}
