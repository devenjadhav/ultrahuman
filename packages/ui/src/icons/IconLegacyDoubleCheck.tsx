import type { IconProps } from './types'

export function IconLegacyDoubleCheck({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 8 10"} fill={"currentColor"} width={size ?? "8"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <path d={"M.557 3.175l2.107 2.107L7.469.476M.557 7.175l2.107 2.107 4.805-4.806"} stroke={"currentColor"} fill={"none"} />
    </svg>
  )
}
