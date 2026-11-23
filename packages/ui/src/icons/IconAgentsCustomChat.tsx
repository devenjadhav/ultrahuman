import type { IconProps } from './types'

export function IconAgentsCustomChat({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M.5 8.172a2.25 2.25 0 0 1 2.25-2.25h9.5a2.25 2.25 0 0 1 2.25 2.25v6a2.25 2.25 0 0 1-2.25 2.25H4.583l-2.968 1.656L.5 17.422z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M19.5 4.172a2.25 2.25 0 0 0-2.25-2.25h-9.5a2.25 2.25 0 0 0-2.25 2.25v6a2.25 2.25 0 0 0 2.25 2.25h7.667l2.968 1.656 1.115-.656z"} />
    </svg>
  )
}
