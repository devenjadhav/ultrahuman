import type { IconProps } from './types'

export function IconCaretSmallDown({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m14.901 9.03-3.31 3.31a2.25 2.25 0 0 1-3.182 0L5.1 9.03l1.06-1.06 3.31 3.31a.75.75 0 0 0 1.061 0l3.31-3.31z"} />
    </svg>
  )
}
