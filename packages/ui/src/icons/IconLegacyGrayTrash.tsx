import type { IconProps } from './types'

export function IconLegacyGrayTrash({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path d={"M4 2.5V0.5H8V2.5M2 2.5V11.5H10V2.5M4 4V10M6 4V10M8 4V10M0.5 2.5H11.5"} stroke={"currentColor"} />
    </svg>
  )
}
