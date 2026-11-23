import type { IconProps } from './types'

export function IconLegacyDropdown({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 6"} fill={"currentColor"} width={size ?? "10"} height={size ?? "6"} {...props} aria-hidden="true" focusable="false">
      <polyline fill={"none"} stroke={"currentColor"} points={"1 1 5 5 9 1"} opacity={".9"} />
    </svg>
  )
}
