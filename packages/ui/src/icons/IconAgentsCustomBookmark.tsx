import type { IconProps } from './types'

export function IconAgentsCustomBookmark({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M13.25.983C14.769.983 16 2.194 16 3.688v14.37l-1.492.76L10 15.656 5.5 18.81 4 18.054V3.688C4 2.194 5.231.983 6.75.983z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M16.002 18.054v.003l-1.492.76L10 15.653 5.502 18.81l-1.5-.757 6-4.213z"} />
    </svg>
  )
}
