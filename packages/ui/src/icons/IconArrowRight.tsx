import type { IconProps } from './types'

export function IconArrowRight({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M17.125 7.618c1.833 1.059 1.833 3.705 0 4.764l-7.25 4.185-.75-1.298 7.25-4.187a1.3 1.3 0 0 0 .377-.332H1.5v-1.5h15.253a1.25 1.25 0 0 0-.378-.333l-7.25-4.186.75-1.298z"} />
    </svg>
  )
}
