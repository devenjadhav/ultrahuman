import type { IconProps } from './types'

export function IconCaretSmallLeft({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M12.03 6.16 8.72 9.47a.75.75 0 0 0 0 1.06l3.31 3.31-1.06 1.061-3.31-3.31a2.25 2.25 0 0 1 0-3.182l3.31-3.31z"} />
    </svg>
  )
}
