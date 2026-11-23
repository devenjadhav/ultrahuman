import type { IconProps } from './types'

export function IconListBullets({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M4 13.25a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M18.5 15.5h-11V14h11zM4 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M18.5 10.75h-11v-1.5h11zM4 3.75a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M18.5 6h-11V4.5h11z"} />
    </svg>
  )
}
