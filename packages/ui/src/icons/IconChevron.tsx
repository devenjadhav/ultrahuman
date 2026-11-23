import type { IconProps } from './types'

export function IconChevron({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 24 24"} fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <polygon points={"6.77 17 12.5 11.43 18.24 17 20 15.28 12.5 8 5 15.28"} />
      <polygon points={"6.77 8 12.5 13.57 18.24 8 20 9.72 12.5 17 5 9.72"} />
      <polygon points={"16 18.112 9.81111111 12 16 5.87733333 14.0888889 4 6 12 14.0888889 20"} />
      <polygon points={"8 18.612 14.1888889 12.5 8 6.37733333 9.91111111 4.5 18 12.5 9.91111111 20.5"} />
    </svg>
  )
}
