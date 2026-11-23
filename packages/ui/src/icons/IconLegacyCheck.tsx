import type { IconProps } from './types'

export function IconLegacyCheck({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 13 11"} fill={"none"} width={size ?? "13"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1.40918 5.5L4.80312 9.5L11.591 1.5"} stroke={"currentColor"} strokeOpacity={"0.35"} strokeWidth={"1.5"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
