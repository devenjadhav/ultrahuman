import type { IconProps } from './types'

export function IconLegacyCalendarHeader({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8 0a8 8 0 0 0-8 8 8 8 0 0 0 8 8 8 8 0 0 0 8-8 8 8 0 0 0-8-8zM3.8 3.55h8.4c.49 0 .9.41.9.9v6.972c0 .49-.41.9-.9.9H3.8a.91.91 0 0 1-.9-.9V4.449c0-.49.41-.898.9-.898zm.1 1.917v5.855h8.2V5.467H3.9z"} />
      <path fill={"currentColor"} d={"M3.9 5.467h8.199v5.855H3.9z"} />
    </svg>
  )
}
