import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsTrello({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"url(#" + id + "-relloa)"} fillRule={"evenodd"} d={"M16.009 2H4A2 2 0 0 0 2 4v12a2 2 0 0 0 2.001 2H16.01A2 2 0 0 0 18 16V4a2 2 0 0 0-1.991-2M5.333 4H8c.736 0 1.333.597 1.333 1.333v9.334C9.333 15.403 8.736 16 8 16H5.333A1.333 1.333 0 0 1 4 14.667V5.333C4 4.597 4.597 4 5.333 4m9.334 0H12c-.736 0-1.333.597-1.333 1.333V10c0 .736.597 1.333 1.333 1.333h2.667c.736 0 1.333-.597 1.333-1.333V5.333C16 4.597 15.403 4 14.667 4"} clipRule={"evenodd"} />
      <defs>
        <linearGradient id={"" + id + "-relloa"} x1={"10.005"} x2={"10.005"} y1={"18"} y2={"2"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#0052CC"} />
          <stop offset={"0.517"} stopColor={"#217EF8"} />
          <stop offset={"1"} stopColor={"#2684FF"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
