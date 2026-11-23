import type { IconProps } from './types'

export function IconInterfaceStatusCheck({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 1a7 7 0 1 0 0 14 7 7 0 0 0 0-14m3.153 4.64a.5.5 0 0 1 .694.72L9 13.027l-2.347-2.26a.5.5 0 0 1 .694-.72L9 11.64z"} />
    </svg>
  )
}
