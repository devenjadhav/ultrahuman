import type { IconProps } from './types'

export function IconAgentsCustomBeaker({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} fillRule={"evenodd"} d={"M13.5 2.75h-1v3.813l4.148 7.775c1.066 1.998-.383 4.412-2.647 4.412H6c-2.265 0-3.714-2.414-2.648-4.412l4.148-7.775V2.75h-1v-1.5h7z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11 15H3.093q.086-.336.259-.662l.446-.838H11zM11 11.75H4.732l.8-1.5H11z"} />
    </svg>
  )
}
