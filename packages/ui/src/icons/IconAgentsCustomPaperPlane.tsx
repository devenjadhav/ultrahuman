import type { IconProps } from './types'

export function IconAgentsCustomPaperPlane({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M2.326 5.158C.884 2.71 3.648-.05 6.093 1.394l10.626 6.24h.003c1.8 1.065 1.799 3.67 0 4.734l-.003.001-10.625 6.237v-.001c-2.446 1.443-5.21-1.316-3.767-3.764v-.002L5.2 10 2.327 5.16z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M13.073 10.75h-8.32l.445-.75-.445-.75h8.32z"} />
    </svg>
  )
}
