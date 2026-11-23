import type { IconProps } from './types'

export function IconImage({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M5.75 7a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
      <path fill={"currentColor"} d={"M16.25 3.5A2.75 2.75 0 0 1 19 6.25v7.5a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75v-7.5A2.75 2.75 0 0 1 3.75 3.5zm-2.525 6.231a1.25 1.25 0 0 0-1.45 0v.001L4.83 15H16.25c.69 0 1.25-.56 1.25-1.25v-1.333zM3.75 5c-.69 0-1.25.56-1.25 1.25v7.5c0 .32.122.613.32.834l8.587-6.076a2.75 2.75 0 0 1 3.187 0l2.906 2.068V6.25c0-.69-.56-1.25-1.25-1.25z"} />
    </svg>
  )
}
