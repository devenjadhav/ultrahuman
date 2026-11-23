import type { IconProps } from './types'

export function IconAgentsCustomBridge({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17 12a2.25 2.25 0 0 1 2.25 2.25v1.5A2.25 2.25 0 0 1 17 18h-1.5a2.25 2.25 0 0 1-2.25-2.25V14h.015a2.25 2.25 0 0 1 2.235-2zM4.5 7a2.25 2.25 0 0 1 2.25 2.25v1.5A2.25 2.25 0 0 1 4.5 13H3a2.25 2.25 0 0 1-2.25-2.25v-1.5A2.25 2.25 0 0 1 3 7zM17 2a2.25 2.25 0 0 1 2.25 2.25v1.5A2.25 2.25 0 0 1 17 8h-1.5a2.25 2.25 0 0 1-2.235-2h-.015V4.25A2.25 2.25 0 0 1 15.5 2z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M13 6h-1.75C10.56 6 10 6.56 10 7.25v5.5c0 .69.56 1.25 1.25 1.25H13v1.5h-1.75a2.75 2.75 0 0 1-2.75-2.75v-2h-2v-1.5h2v-2a2.75 2.75 0 0 1 2.75-2.75H13z"} />
    </svg>
  )
}
