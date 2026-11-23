import type { IconProps } from './types'

export function IconAgentsCustomTerminal({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M16.25 3A2.75 2.75 0 0 1 19 5.75v8.5A2.75 2.75 0 0 1 16.25 17H3.75A2.75 2.75 0 0 1 1 14.25v-8.5A2.75 2.75 0 0 1 3.75 3z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m8.875 8.196-2.75 1.588a.25.25 0 0 0 0 .433l2.75 1.588-.75 1.299-2.75-1.588c-1.167-.674-1.167-2.357 0-3.03l2.75-1.589zM14.625 8.485c1.166.674 1.166 2.357 0 3.03l-2.75 1.588-.75-1.298 2.75-1.588a.25.25 0 0 0 0-.433l-2.75-1.588.75-1.298z"} />
    </svg>
  )
}
