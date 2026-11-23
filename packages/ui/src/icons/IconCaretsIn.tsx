import type { IconProps } from './types'

export function IconCaretsIn({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.91 12.16a2.25 2.25 0 0 1 3.18 0l4.44 4.439-1.06 1.06-4.44-4.44a.75.75 0 0 0-1.06 0l-4.44 4.44-1.06-1.06zM16.53 3.401l-4.44 4.44a2.25 2.25 0 0 1-3.18 0L4.47 3.4l1.06-1.06 4.44 4.44a.75.75 0 0 0 1.06 0l4.44-4.44z"} />
    </svg>
  )
}
