import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsClickup({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"url(#" + id + "-ickupa)"} d={"m2.61 14.31 2.727-2.002c1.449 1.813 2.989 2.648 4.702 2.648 1.704 0 3.2-.825 4.584-2.624l2.766 1.954c-1.996 2.594-4.477 3.964-7.35 3.964-2.863 0-5.368-1.361-7.43-3.94"} />
      <path fill={"url(#" + id + "-ickupb)"} d={"M10.03 5.607 5.176 9.616 2.932 7.122 10.04 1.25l7.053 5.876-2.255 2.486z"} />
      <defs>
        <linearGradient id={"" + id + "-ickupa"} x1={"2.61"} x2={"17.389"} y1={"416.415"} y2={"416.415"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#8930FD"} />
          <stop offset={"1"} stopColor={"#49CCF9"} />
        </linearGradient>
        <linearGradient id={"" + id + "-ickupb"} x1={"2.932"} x2={"17.093"} y1={"570.225"} y2={"570.225"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#FF02F0"} />
          <stop offset={"1"} stopColor={"#FFC800"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
