import type { IconProps } from './types'

export function IconInterfaceStarFilled({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10.585 2.406a.624.624 0 0 0-1.17 0L7.71 6.966l-4.863.212a.624.624 0 0 0-.361 1.112l3.81 3.03-1.302 4.691a.624.624 0 0 0 .947.688L10 14.012l4.06 2.687a.624.624 0 0 0 .945-.688l-1.3-4.69 3.81-3.031a.624.624 0 0 0-.362-1.112l-4.863-.213z"} />
    </svg>
  )
}
