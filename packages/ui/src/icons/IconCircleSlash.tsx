import type { IconProps } from './types'

export function IconCircleSlash({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 1.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17M5.871 4.348a7 7 0 0 0 6.959 12.054zM10 3a7 7 0 0 0-2.831.598l6.959 12.053A7 7 0 0 0 10 3"} />
    </svg>
  )
}
