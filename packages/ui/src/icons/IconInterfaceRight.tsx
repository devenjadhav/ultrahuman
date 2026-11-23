import type { IconProps } from './types'

export function IconInterfaceRight({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"m5 2 6 6-6 6"} />
    </svg>
  )
}
