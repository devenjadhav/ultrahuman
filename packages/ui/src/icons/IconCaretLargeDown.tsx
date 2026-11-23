import type { IconProps } from './types'

export function IconCaretLargeDown({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m17.78 7.858-5.836 5.836a2.75 2.75 0 0 1-3.888 0L2.22 7.858l1.06-1.06 5.836 5.836a1.25 1.25 0 0 0 1.768 0l5.836-5.836z"} />
    </svg>
  )
}
