import type { IconProps } from './types'

export function IconMobile({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 14a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
      <path fill={"currentColor"} d={"M13.75.5a2.75 2.75 0 0 1 2.75 2.75v13.5a2.75 2.75 0 0 1-2.75 2.75h-7.5a2.75 2.75 0 0 1-2.75-2.75V3.25A2.75 2.75 0 0 1 6.25.5zM6.25 2C5.56 2 5 2.56 5 3.25v13.5c0 .69.56 1.25 1.25 1.25h7.5c.69 0 1.25-.56 1.25-1.25V3.25C15 2.56 14.44 2 13.75 2z"} />
    </svg>
  )
}
