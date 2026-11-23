import type { IconProps } from './types'

export function IconAgentsCustomLetter({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M19 13.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75V3.5h18z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m19 6.717-7.398 5.268a2.75 2.75 0 0 1-3.188.002L1 6.717V3.5h18z"} />
    </svg>
  )
}
