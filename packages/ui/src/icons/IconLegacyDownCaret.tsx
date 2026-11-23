import type { IconProps } from './types'

export function IconLegacyDownCaret({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 6.7"} fill={"currentColor"} width={size ?? "100%"} height={size ?? "100%"} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M6 6.7l-6-6L.7 0 6 5.3 11.3 0l.7.7z"} />
    </svg>
  )
}
