import type { IconProps } from './types'

export function IconInterfaceControls({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"M8.5 4H14M2 4h2.667m0 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0ZM2 8h5.5m3.833 0H14m-2.667 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM10 12h4M2 12h4m0 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0Z"} />
    </svg>
  )
}
