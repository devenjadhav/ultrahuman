import type { IconProps } from './types'

export function IconArrowsExpand({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M9.53 11.53 4.56 16.5H8.5V18H4.25c-.347 0-.675-.081-.969-.222v.002l-.006-.005a2.25 2.25 0 0 1-1.051-1.051l-.004-.004v-.002A2.24 2.24 0 0 1 2 15.75V11.5h1.5v3.94l4.97-4.97zM15.75 2c.347 0 .674.08.968.22h.002l.004.004c.459.22.83.592 1.051 1.051l.005.005-.002.001c.14.294.222.622.222.969V8.5h-1.5V4.56l-4.97 4.97-1.06-1.06 4.97-4.97H11.5V2z"} />
    </svg>
  )
}
