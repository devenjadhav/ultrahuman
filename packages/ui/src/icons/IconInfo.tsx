import type { IconProps } from './types'

export function IconInfo({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10.75 14.5h-1.5V10H8.5V8.5h2.25zM10 5.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2"} />
      <path fill={"currentColor"} d={"M10 1.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14"} />
    </svg>
  )
}
