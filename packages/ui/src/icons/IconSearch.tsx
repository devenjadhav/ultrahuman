import type { IconProps } from './types'

export function IconSearch({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M9.75 1a7.25 7.25 0 0 1 4.255 13.12l2.644 4.58-1.298.75-2.646-4.583a7.2 7.2 0 0 1-2.955.633 7.25 7.25 0 1 1 0-14.5m0 1.5a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5"} />
    </svg>
  )
}
