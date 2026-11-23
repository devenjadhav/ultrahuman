import type { IconProps } from './types'

export function IconInterfaceSearch({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} stroke={"transparent"} width={size ?? 16} height={size ?? 16} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"M9.784 9.784 14 14m-2.919-7.46A4.54 4.54 0 1 1 2 6.54a4.54 4.54 0 0 1 9.081 0Z"} />
    </svg>
  )
}
