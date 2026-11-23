import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyPlus({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_1470_26150)"}>
        <path d={"M6.5 5.5H12V6.5H6.5V12H5.5V6.5H0V5.5H5.5V0H6.5V5.5Z"} fill={"red"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_1470_26150"}>
          <rect width={"12"} height={"12"} fill={"white"} />
        </clipPath>
      </defs>
    </svg>
  )
}
