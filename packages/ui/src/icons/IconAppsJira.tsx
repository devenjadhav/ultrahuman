import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsJira({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M17.422 1.933H9.928a3.38 3.38 0 0 0 3.38 3.38h1.378v1.335a3.38 3.38 0 0 0 3.38 3.38v-7.45a.645.645 0 0 0-.644-.645"} />
      <path fill={"url(#" + id + "-sjiraa)"} d={"M13.708 5.67H6.214a3.38 3.38 0 0 0 3.38 3.38h1.379v1.334a3.38 3.38 0 0 0 3.38 3.38v-7.45a.645.645 0 0 0-.645-.645"} />
      <path fill={"url(#" + id + "-sjirab)"} d={"M9.994 9.405H2.5a3.38 3.38 0 0 0 3.38 3.38H7.26v1.335a3.38 3.38 0 0 0 3.38 3.38v-7.45a.645.645 0 0 0-.645-.645"} />
      <defs>
        <linearGradient id={"" + id + "-sjiraa"} x1={"14.197"} x2={"11.008"} y1={"5.677"} y2={"8.966"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.176"} stopColor={"#0052CC"} />
          <stop offset={"1"} stopColor={"#2684FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-sjirab"} x1={"10.699"} x2={"7.012"} y1={"9.434"} y2={"13.021"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.176"} stopColor={"#0052CC"} />
          <stop offset={"1"} stopColor={"#2684FF"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
