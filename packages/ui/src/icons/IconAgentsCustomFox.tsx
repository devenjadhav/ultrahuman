import type { IconProps } from './types'

export function IconAgentsCustomFox({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M3.937 7.47c3.323-3.353 8.805-3.353 12.128 0l3.242 3.272-7.64 7.316a2.42 2.42 0 0 1-3.332 0l-7.64-7.316z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M14 10.079c0 .679-.56 1.229-1.25 1.229s-1.25-.55-1.25-1.23c0-.678.56-1.228 1.25-1.228S14 9.4 14 10.079M8.5 10.079c0 .679-.56 1.229-1.25 1.229S6 10.758 6 10.078C6 9.4 6.56 8.85 7.25 8.85s1.25.55 1.25 1.229M11.5 16.47c0 .815-.672 1.476-1.5 1.476s-1.5-.66-1.5-1.476c0-.814.672-1.474 1.5-1.474s1.5.66 1.5 1.475M3 1.915C3 .91 4.35.552 4.864 1.419l2.367 3.99A8.45 8.45 0 0 0 3.94 7.469L3 8.416zM15.136 1.419C15.65.552 17 .911 17 1.915v6.493l-.932-.94a8.45 8.45 0 0 0-3.3-2.06z"} />
    </svg>
  )
}
