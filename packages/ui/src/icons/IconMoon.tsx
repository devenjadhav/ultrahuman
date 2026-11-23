import type { IconProps } from './types'

export function IconMoon({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M9.233 2.201A7 7 0 0 0 16 11c.623 0 1.227-.08 1.8-.232l.917.917a8.5 8.5 0 1 1-10.4-10.401zm-1.692.953A7.002 7.002 0 0 0 10.5 16.5a7 7 0 0 0 6.344-4.041q-.417.04-.844.041a8.5 8.5 0 0 1-8.459-9.346"} />
    </svg>
  )
}
