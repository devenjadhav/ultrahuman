import type { IconProps } from './types'

export function IconAgentsCustomTuning({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m13.105 2.263-4.25 7.361a.75.75 0 0 0 1.3.75l4.25-7.361 3.896 2.25-4.25 7.361a5.25 5.25 0 0 1-4.975 2.607l-2.378 4.12-3.896-2.25 2.379-4.122a5.25 5.25 0 0 1-.223-5.605L9.208.013z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m18.3 5.265-1.75 3.031-3.897-2.25 1.751-3.031zm-5.195-3.002-1.75 3.031-3.897-2.25L9.208.012z"} />
    </svg>
  )
}
