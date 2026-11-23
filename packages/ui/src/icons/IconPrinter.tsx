import type { IconProps } from './types'

export function IconPrinter({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15.5 9H13V7.5h2.5z"} />
      <path fill={"currentColor"} d={"M15.5 4.5h.75A2.75 2.75 0 0 1 19 7.25v5A2.75 2.75 0 0 1 16.25 15h-.75v3.5h-11V15h-.75A2.75 2.75 0 0 1 1 12.25v-5A2.75 2.75 0 0 1 3.75 4.5h.75v-3h11zM6 17h8v-5H6zM3.75 6c-.69 0-1.25.56-1.25 1.25v5c0 .69.56 1.25 1.25 1.25h.75v-3h11v3h.75c.69 0 1.25-.56 1.25-1.25v-5c0-.69-.56-1.25-1.25-1.25zM6 4.5h8V3H6z"} />
    </svg>
  )
}
