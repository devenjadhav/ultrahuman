import type { IconProps } from './types'

export function IconCircular({size, ...props}: IconProps) {
  return (
    <svg viewBox={"25 25 50 50"} fill={"currentColor"} width={size ?? "100%"} height={size ?? "100%"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"50"} cy={"50"} r={"20"} fill={"none"} strokeMiterlimit={"1"} />
    </svg>
  )
}
