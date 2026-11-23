import type { IconProps } from './types'

export function IconOriginSwitchIndicator({size, ...props}: IconProps) {
  return (
    <svg fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <rect x={"1"} y={"1"} strokeWidth={"1"} />
      <g>
        <circle />
        <path fill={"currentColor"} />
      </g>
    </svg>
  )
}
