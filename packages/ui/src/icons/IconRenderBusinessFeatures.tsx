import type { IconProps } from './types'

export function IconRenderBusinessFeatures({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 15 12"} fill={"none"} width={size ?? "15"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1 6L5.24242 11L13.7273 1"} stroke={"currentColor"} strokeWidth={"1.5"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
