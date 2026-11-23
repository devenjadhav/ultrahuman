import type { IconProps } from './types'

export function IconLegacyGrayFlag({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 9 12"} fill={"none"} width={size ?? "9"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M0.5 0.5V11.5H1.53896V6.73377H8.5L5.39351 3.61688L7.45792 1.53896L8.5 0.5H0.5ZM6.00649 5.69481L3.93065 3.61896V3.61688L3.92961 3.61481L6.00649 1.53896H1.53896V5.69481H6.00649Z"} fill={"currentColor"} />
    </svg>
  )
}
