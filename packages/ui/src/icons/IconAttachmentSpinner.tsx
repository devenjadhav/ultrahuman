import type { IconProps } from './types'

export function IconAttachmentSpinner({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 20 20"} fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <circle cx={"10"} cy={"10"} r={"7"} />
      <path d={"M10 3a7 7 0 1 1-6.761 8.812"} />
    </svg>
  )
}
