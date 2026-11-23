import type { IconProps } from './types'

export function IconXSmall({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14.78 6.28 11.06 10l3.72 3.72-1.06 1.06L10 11.06l-3.72 3.72-1.06-1.06L8.94 10 5.22 6.28l1.06-1.06L10 8.94l3.72-3.72z"} />
    </svg>
  )
}
