import type { IconProps } from './types'

export function IconAgentsCustomClipboard({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <rect width={"14"} height={"16.75"} x={"3"} y={"2.25"} fill={"var(--origin-color-icon-agent-secondary)"} rx={"2.75"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M13.5 13.5h-7V12h7zM13.5 10.5h-7V9h7zM11.25.5A2.75 2.75 0 0 1 14 3.25V5.5H6V3.25A2.75 2.75 0 0 1 8.75.5z"} />
    </svg>
  )
}
