import type { IconProps } from './types'

export function IconAgentsCustomFolderOpen({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M8.81 4.5h6.94c.966 0 1.75.784 1.75 1.75v8c0 1.519-1.23 2.75-2.749 2.75H3.75A2.75 2.75 0 0 1 1 14.25v-10c0-.966.784-1.75 1.75-1.75h4.06z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.248 7.5a1.75 1.75 0 0 1 1.72 2.072l-.972 5.185A2.75 2.75 0 0 1 16.293 17H3.748q-.209 0-.408-.03l.278-1.478.008.001 1.232-6.565A1.75 1.75 0 0 1 6.578 7.5z"} />
    </svg>
  )
}
