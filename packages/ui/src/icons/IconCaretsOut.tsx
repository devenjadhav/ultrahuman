import type { IconProps } from './types'

export function IconCaretsOut({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m16.03 12.902-4.44 4.439a2.25 2.25 0 0 1-3.18 0l-4.44-4.44 1.06-1.06 4.44 4.44a.75.75 0 0 0 1.06 0l4.44-4.44zM8.41 2.658a2.25 2.25 0 0 1 3.18 0l4.44 4.44-1.06 1.06-4.44-4.439a.75.75 0 0 0-1.06 0l-4.44 4.44-1.06-1.061z"} />
    </svg>
  )
}
