import type { IconProps } from './types'

export function IconBuilding({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M6.5 13a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 13a1 1 0 1 1 0 2 1 1 0 0 1 0-2M6.5 9a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 9a1 1 0 1 1 0 2 1 1 0 0 1 0-2M6.5 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2"} />
      <path fill={"currentColor"} d={"M11.25 1.5A2.75 2.75 0 0 1 14 4.25V6h1.25a2.25 2.25 0 0 1 2.25 2.25V17H20v1.5H0V17h2.5V4.25A2.75 2.75 0 0 1 5.25 1.5zM14 17h2V8.25a.75.75 0 0 0-.75-.75H14zM5.25 3C4.56 3 4 3.56 4 4.25V17h8.5V4.25c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
