import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyLightGrayTrash({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 11 12"} fill={"none"} width={size ?? "11"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_805_47141)"}>
        <path d={"M4 4H3V10H4V4Z"} fill={"black"} fillOpacity={"0.3"} />
        <path d={"M6 4H5V10H6V4Z"} fill={"black"} fillOpacity={"0.3"} />
        <path d={"M8 4H7V10H8V4Z"} fill={"black"} fillOpacity={"0.3"} />
        <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M1 12H10V3H11V2H8V0H3V2H0V3H1V12ZM9 11H2V3H9V11ZM4 1V2H7V1H4Z"} fill={"black"} fillOpacity={"0.3"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_805_47141"}>
          <rect width={"11"} height={"12"} fill={"white"} />
        </clipPath>
      </defs>
    </svg>
  )
}
