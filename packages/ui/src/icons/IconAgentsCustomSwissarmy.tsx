import type { IconProps } from './types'

export function IconAgentsCustomSwissarmy({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M3.602 17.163A2.5 2.5 0 0 1 1.835 14.1L5.458.578a5 5 0 0 1 3.536 6.124l-2.33 8.693a2.5 2.5 0 0 1-3.062 1.768M15.485 13.783a1 1 0 1 1 .517 1.932l-.724.194.388 1.449.724-.194a2.5 2.5 0 1 0-1.294-4.83l-.724.194.388 1.45zM13.672 7.021a1 1 0 1 1 .518 1.932l-.725.194.388 1.45.725-.195a2.5 2.5 0 1 0-1.294-4.83l-.725.194.389 1.45z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M14.578 10.402a1 1 0 0 1 .518 1.932l-.724.194.388 1.45.725-.195a2.5 2.5 0 1 0-1.295-4.83l-.725.194.388 1.45zM12.77 3.64a1 1 0 0 1 .517 1.932l-.724.194.388 1.45.724-.195a2.5 2.5 0 0 0-1.294-4.83l-.724.195.388 1.448z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M19 14.75A3.25 3.25 0 0 1 15.75 18H4.25a3.25 3.25 0 0 1 0-6.5h11.5A3.25 3.25 0 0 1 19 14.75"} />
    </svg>
  )
}
