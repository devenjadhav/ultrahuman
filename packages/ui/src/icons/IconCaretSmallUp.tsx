import type { IconProps } from './types'

export function IconCaretSmallUp({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.41 7.66a2.25 2.25 0 0 1 3.18 0l3.311 3.31-1.06 1.06-3.31-3.31a.75.75 0 0 0-1.061 0l-3.31 3.31-1.061-1.06z"} />
    </svg>
  )
}
