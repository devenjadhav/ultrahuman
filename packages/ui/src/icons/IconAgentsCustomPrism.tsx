import type { IconProps } from './types'

export function IconAgentsCustomPrism({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m10.615 1.321 8 11.5-.232 1.074-8 4.75h-.766l-8-4.75-.232-1.074 8-11.5z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m18.615 12.821-.232 1.074-8 4.75H10V1.32h.615z"} />
    </svg>
  )
}
