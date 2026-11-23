import type { IconProps } from './types'

export function IconCalendarFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M17.648 9c-1.762 4.66-6.075 8.04-11.174 8.5H4.75A2.75 2.75 0 0 1 2 14.75V9zM18 14.75a2.75 2.75 0 0 1-2.75 2.75h-3.395A14.8 14.8 0 0 0 18 11.734zM7 3h6V1.5h1.5V3h.75A2.75 2.75 0 0 1 18 5.75V7.5H2V5.75A2.75 2.75 0 0 1 4.75 3h.75V1.5H7z"} />
    </svg>
  )
}
