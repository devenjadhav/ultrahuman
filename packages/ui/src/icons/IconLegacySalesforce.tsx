import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacySalesforce({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path d={"M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16Z"} fill={"url(#" + id + "-salesforce-" + id + "-a)"} />
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M7.161 5.262a1.753 1.753 0 0 1 2.811.371c.274-.122.57-.185.871-.185 1.19 0 2.157.973 2.157 2.175a2.166 2.166 0 0 1-2.583 2.133 1.579 1.579 0 0 1-2.065.65 1.798 1.798 0 0 1-3.34-.082A1.678 1.678 0 0 1 3 8.674c-.001-.625.335-1.169.833-1.463a1.941 1.941 0 0 1 3.327-1.947"} fill={"currentColor"} />
      <defs>
        <linearGradient id={"" + id + "-salesforce-" + id + "-a"} x1={"0"} y1={"0"} x2={"17.998"} y2={"5.097"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#0789CE"} />
          <stop offset={"1"} stopColor={"#C6EBFF"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
