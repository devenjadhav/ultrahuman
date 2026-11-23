import type { IconProps } from './types'

export function IconAgentsCustomHourglass({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M13.75 1A2.25 2.25 0 0 1 16 3.25v2.071L11.087 10 16 14.679v2.071A2.25 2.25 0 0 1 13.75 19h-7.5A2.25 2.25 0 0 1 4 16.75v-2.071L8.912 10 4 5.321V3.25A2.25 2.25 0 0 1 6.25 1z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.871 17.5c-.309.873-1.14 1.5-2.119 1.5h-7.5c-.98 0-1.81-.627-2.12-1.5zM16 5.321l-5.25 5V15.5h-1.5v-5.18L4 5.321V4.25h12z"} />
    </svg>
  )
}
