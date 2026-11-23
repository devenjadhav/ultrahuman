import type { IconProps } from './types'

export function IconArrowsCollapse({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M7.25 10.5c.347 0 .674.08.968.22h.002l.004.004c.459.22.83.592 1.051 1.051l.005.005-.002.001c.14.294.222.622.222.969V17H8v-3.94l-5.72 5.72-1.06-1.06L6.94 12H3v-1.5zM18.78 2.28 13.06 8H17v1.5h-4.25c-.347 0-.675-.081-.969-.222v.002l-.006-.005a2.25 2.25 0 0 1-1.051-1.051l-.004-.004v-.002c-.14-.294-.22-.621-.22-.968V3H12v3.94l5.72-5.72z"} />
    </svg>
  )
}
