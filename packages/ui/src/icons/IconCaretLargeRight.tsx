import type { IconProps } from './types'

export function IconCaretLargeRight({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M13.694 8.056a2.75 2.75 0 0 1 0 3.888L7.858 17.78l-1.06-1.06 5.836-5.836a1.25 1.25 0 0 0 0-1.768L6.798 3.28l1.06-1.06z"} />
    </svg>
  )
}
