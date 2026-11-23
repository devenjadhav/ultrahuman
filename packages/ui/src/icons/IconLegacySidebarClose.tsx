import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacySidebarClose({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 14 14"} fill={"none"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_3513_51046)"}>
        <path d={"M4.00098 0.500488V13.5005M1.00098 13.5005H13.0002C13.2763 13.5005 13.5002 13.2766 13.5002 13.0005L13.5009 1.00052C13.501 0.724368 13.2771 0.500491 13.0009 0.500491L1.00106 0.500488C0.724915 0.500488 0.501058 0.724344 0.501056 1.00049L0.50098 13.0005C0.500978 13.2766 0.724836 13.5005 1.00098 13.5005Z"} stroke={"red"} strokeLinecap={"square"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_3513_51046"}>
          <rect width={"14"} height={"14"} fill={"white"} transform={"translate(0.000976562 0.000488281)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
