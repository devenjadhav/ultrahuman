import type { IconProps } from './types'

export function IconPlanStepIndicator({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"8"} cy={"8"} r={"7"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeDasharray={"25 75"} />
    </svg>
  )
}
