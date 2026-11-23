import type { IconProps } from './types'

export function IconAgentsCustomToolbox({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M19 14.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 14.75v-7A2.75 2.75 0 0 1 3.75 5h12.5A2.75 2.75 0 0 1 19 7.75z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M7.5 10.5h5V9H14v1.5h5V12h-5v1.5h-1.5V12h-5v1.5H6V12H1v-1.5h5V9h1.5zM11.727 1.45A2.25 2.25 0 0 1 14 3.7V5h-1.5V3.7a.75.75 0 0 0-.758-.75l-3.5.035a.75.75 0 0 0-.742.75V5H6V3.736a2.25 2.25 0 0 1 2.227-2.25z"} />
    </svg>
  )
}
