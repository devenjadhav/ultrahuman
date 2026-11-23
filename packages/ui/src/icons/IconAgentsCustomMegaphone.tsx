import type { IconProps } from './types'

export function IconAgentsCustomMegaphone({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17.75 1.5V17h-1.5c0-.174-.109-.517-.472-.986-.347-.45-.871-.94-1.542-1.393C13.061 13.826 11.04 13 9 13H5a2.75 2.75 0 0 1-2.75-2.75v-2A2.75 2.75 0 0 1 5 5.5h4c2.038 0 3.894-.713 5.236-1.621.671-.454 1.195-.943 1.542-1.393.363-.47.472-.812.472-.986z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M9.75 17.25c0 .414.336.75.75.75h1.25v1.5H10.5a2.25 2.25 0 0 1-2.25-2.25V13H5a2.75 2.75 0 0 1-2.75-2.75v-2A2.75 2.75 0 0 1 5 5.5h4q.38 0 .75-.032z"} />
    </svg>
  )
}
