import type { IconProps } from './types'

export function IconLegacyPaperclip({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 18 8"} fill={"currentColor"} width={size ?? "19px"} height={size ?? "8px"} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15 2H6c-1.1 0-2 .9-2 2s.9 2 2 2h8V5H6c-.6 0-1-.4-1-1s.4-1 1-1h9c1.1 0 2 .9 2 2s-.9 2-2 2H4C2.3 7 1 5.7 1 4s1.3-3 3-3h10V0H4C1.8 0 0 1.8 0 4s1.8 4 4 4h11c1.7 0 3-1.3 3-3s-1.3-3-3-3z"} />
    </svg>
  )
}
