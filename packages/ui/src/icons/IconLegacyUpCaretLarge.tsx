import type { IconProps } from './types'

export function IconLegacyUpCaretLarge({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 7"} fill={"currentColor"} width={size ?? "12"} height={size ?? "7"} {...props} aria-hidden="true" focusable="false">
      <path d={"M 6 0 L 0 6.268 L 0.7 7 L 6 1.463 L 11.3 7 L 12 6.268 L 6 0 Z"} fill={"currentColor"} />
    </svg>
  )
}
