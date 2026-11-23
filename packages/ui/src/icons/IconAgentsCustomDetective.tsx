import type { IconProps } from './types'

export function IconAgentsCustomDetective({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M5.5 13.275c1.105 0 2 .88 2 1.967 0 1.086-.895 1.966-2 1.966s-2-.88-2-1.966.895-1.967 2-1.967M14.5 13.275c1.105 0 2 .88 2 1.967 0 1.086-.895 1.966-2 1.966s-2-.88-2-1.966.895-1.967 2-1.967M13.09.983c1.324 0 2.46.927 2.704 2.206l1.079 5.661H19v1.475H1V8.85h2.129l1.079-5.66C4.452 1.91 5.588.982 6.911.982z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M14.5 11.8c1.933 0 3.5 1.54 3.5 3.442 0 1.9-1.567 3.441-3.5 3.441s-3.5-1.54-3.5-3.441l.002-.088a1.44 1.44 0 0 0-1.004-.404c-.39 0-.741.152-1 .4l.002.092c0 1.9-1.567 3.441-3.5 3.441S2 17.143 2 15.242 3.567 11.8 5.5 11.8c1.34 0 2.503.741 3.09 1.828a2.96 2.96 0 0 1 1.408-.353c.511 0 .99.13 1.41.355A3.51 3.51 0 0 1 14.5 11.8m-9 1.475c-1.105 0-2 .88-2 1.967 0 1.086.895 1.966 2 1.966s2-.88 2-1.966c0-1.087-.895-1.967-2-1.967m9 0c-1.105 0-2 .88-2 1.967 0 1.086.895 1.966 2 1.966s2-.88 2-1.966c0-1.087-.895-1.967-2-1.967"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M16.873 8.85H3.129l.281-1.475h13.182z"} />
    </svg>
  )
}
