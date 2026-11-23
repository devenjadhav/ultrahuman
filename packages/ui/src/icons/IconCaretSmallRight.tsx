import type { IconProps } from './types'

export function IconCaretSmallRight({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M12.34 8.41a2.25 2.25 0 0 1 0 3.18l-3.31 3.311-1.06-1.06 3.31-3.31a.75.75 0 0 0 0-1.061L7.97 6.16l1.06-1.061z"} />
    </svg>
  )
}
