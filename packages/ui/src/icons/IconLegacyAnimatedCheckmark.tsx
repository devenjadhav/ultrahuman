import type { IconProps } from './types'

export function IconLegacyAnimatedCheckmark({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 17 11"} fill={"none"} width={size ?? "17"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <path className={"Animated-checkmark"} d={"M0.720703 5.03799L5.80812 9.92419C5.80812 9.92419 12.2952 3.99043 15.3786 0.900391"} strokeWidth={"1.43"} strokeLinecap={"round"} />
    </svg>
  )
}
