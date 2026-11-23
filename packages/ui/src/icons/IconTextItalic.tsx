import type { IconProps } from './types'

export function IconTextItalic({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M15.5 5h-3.18L9.24 16h3.26v1.5h-8V16h3.18l3.08-11H7.5V3.5h8z"} />
    </svg>
  )
}
