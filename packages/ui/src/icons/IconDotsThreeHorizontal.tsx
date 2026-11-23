import type { IconProps } from './types'

export function IconDotsThreeHorizontal({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M4.5 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M15.5 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3"} />
    </svg>
  )
}
