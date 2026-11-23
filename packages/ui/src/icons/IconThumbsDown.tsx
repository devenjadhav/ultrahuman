import type { IconProps } from './types'

export function IconThumbsDown({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15.302 3a2.75 2.75 0 0 1 2.659 2.05l1.447 5.5A2.75 2.75 0 0 1 16.75 14H12.5v2.25A2.75 2.75 0 0 1 9.75 19H7.414l-1.249-5H2V3zM7.5 4.5v8.658L8.585 17.5H9.75c.69 0 1.25-.56 1.25-1.25V12.5h5.749a1.25 1.25 0 0 0 1.209-1.568l-1.447-5.5A1.25 1.25 0 0 0 15.3 4.5zm-4 0v8H6v-8z"} />
    </svg>
  )
}
