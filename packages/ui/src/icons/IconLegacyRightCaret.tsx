import type { IconProps } from './types'

export function IconLegacyRightCaret({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 6 11"} fill={"currentColor"} width={size ?? "6"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <path d={"M.5.55L5.45 5.5.5 10.45"} stroke={"currentColor"} fill={"none"} />
    </svg>
  )
}
