import type { IconProps } from './types'

export function IconInterfaceInfo({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} d={"M8 7.487v3.3m0-5.511v.011M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0"} />
    </svg>
  )
}
