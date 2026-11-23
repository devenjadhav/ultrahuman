import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsConfluence({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <g opacity={"0.65"}>
        <path fill={"url(#" + id + "-uencea)"} d={"M1.923 14.538c-.174.262-.37.566-.536.808a.47.47 0 0 0 .18.671l3.481 1.976c.122.07.27.091.41.06a.53.53 0 0 0 .332-.228c.14-.215.319-.494.514-.793 1.38-2.099 2.766-1.842 5.268-.74l3.451 1.513c.131.058.281.064.417.018a.52.52 0 0 0 .304-.265l1.657-3.457c.117-.247-.002-.535-.267-.647a438 438 0 0 1-3.482-1.526c-4.691-2.102-8.679-1.966-11.729 2.61"} />
        <path fill={"url(#" + id + "-uenceb)"} d={"M18.03 6.057c.188-.305.398-.659.577-.94a.575.575 0 0 0-.193-.784l-3.747-2.302a.577.577 0 0 0-.821.19c-.15.25-.343.576-.553.924-1.485 2.446-2.977 2.147-5.67.863L3.92 2.253a.577.577 0 0 0-.775.288L1.361 6.569a.575.575 0 0 0 .288.754c.784.368 2.343 1.102 3.747 1.778 5.06 2.446 9.352 2.282 12.635-3.044"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-uencea"} x1={"1600.79"} x2={"1261.13"} y1={"849.871"} y2={"4.916"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.18"} stopColor={"#0052CC"} />
          <stop offset={"1"} stopColor={"#2684FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-uenceb"} x1={"17.396"} x2={"436.493"} y1={"-107.373"} y2={"854.567"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.18"} stopColor={"#0052CC"} />
          <stop offset={"1"} stopColor={"#2684FF"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
