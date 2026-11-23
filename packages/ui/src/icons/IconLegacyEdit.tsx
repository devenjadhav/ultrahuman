import type { IconProps } from './types'

export function IconLegacyEdit({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 9"} fill={"none"} width={size ?? "10"} height={size ?? "9"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1 8.5V6.25L6.625 1L8.5 3.25L3.25 8.5H1Z"} stroke={"currentColor"} />
    </svg>
  )
}
