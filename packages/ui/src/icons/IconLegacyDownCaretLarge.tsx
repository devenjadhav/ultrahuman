import type { IconProps } from './types'

export function IconLegacyDownCaretLarge({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 7"} fill={"currentColor"} width={size ?? "12"} height={size ?? "7"} {...props} aria-hidden="true" focusable="false">
      <path d={"M 6 7 L 0 0.732 L 0.7 0 L 6 5.537 L 11.3 0 L 12 0.732 L 6 7 Z"} fill={"currentColor"} />
    </svg>
  )
}
