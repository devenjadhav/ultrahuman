import type { IconProps } from './types'

export function IconInterfaceClose({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"m3 3 5 5m5 5L8 8m0 0 5-5M8 8l-5 5"} />
    </svg>
  )
}
