import type { IconProps } from './types'

export function IconLegacyDropdownLarge({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 14 8"} fill={"none"} width={size ?? "14"} height={size ?? "8"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1 7.78125L7 1.65625L13 7.78125"} stroke={"currentColor"} />
    </svg>
  )
}
