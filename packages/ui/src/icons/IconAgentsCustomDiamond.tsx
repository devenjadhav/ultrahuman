import type { IconProps } from './types'

export function IconAgentsCustomDiamond({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.937 6.799c.75.883.707 2.19-.099 3.021l.001.001-6.865 7.167-.004.005a2.75 2.75 0 0 1-3.94 0l-.005-.005-6.864-7.167a2.25 2.25 0 0 1-.099-3.022l3.59-4.225h10.695z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M19.47 8.324a2.24 2.24 0 0 1-.632 1.496l.001.001-6.865 7.167-.004.005a2.74 2.74 0 0 1-1.937.83L6.255 8.324zM8.84 2.574l-2.59 5.75H.528c-.016-.54.16-1.085.534-1.525l3.59-4.225z"} />
    </svg>
  )
}
