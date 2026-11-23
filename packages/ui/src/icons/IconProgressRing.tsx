import type { IconProps } from './types'

export function IconProgressRing({size, ...props}: IconProps) {
  return (
    <svg fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <circle fill={"transparent"} stroke={"rgba(191, 200, 210, 0.3)"} />
      <circle stroke={"#27ACF4"} fill={"transparent"} />
    </svg>
  )
}
