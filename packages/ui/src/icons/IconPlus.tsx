import type { IconProps } from './types'

export function IconPlus({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10.75 9.25h6.75v1.5h-6.75v6.75h-1.5v-6.75H2.5v-1.5h6.75V2.5h1.5z"} />
    </svg>
  )
}
