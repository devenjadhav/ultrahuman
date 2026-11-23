import type { IconProps } from './types'

export function IconMinus({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M17.5 10.75h-15v-1.5h15z"} />
    </svg>
  )
}
