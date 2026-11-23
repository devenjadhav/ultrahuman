import type { IconProps } from './types'

export function IconAgentsCustomPinwheel({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M1 10h9v5.5H5.75A4.75 4.75 0 0 1 1 10.75zM19 10h-9V4.5h4.25A4.75 4.75 0 0 1 19 9.25z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10 19v-9h5.5v4.25A4.75 4.75 0 0 1 10.75 19zM10 1v9H4.5V5.75A4.75 4.75 0 0 1 9.25 1z"} />
    </svg>
  )
}
