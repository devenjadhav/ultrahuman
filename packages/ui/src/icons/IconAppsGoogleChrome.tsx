import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsGoogleChrome({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-hromea)"}>
        <path fill={"#fff"} d={"M10 14.248a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5"} />
        <path fill={"url(#" + id + "-hromeb)"} d={"M10 5.75h7.36a8.498 8.498 0 0 0-14.72.001l3.68 6.374h.003A4.244 4.244 0 0 1 10 5.75"} />
        <path fill={"#1A73E8"} d={"M10 13.365a3.365 3.365 0 1 0 0-6.73 3.365 3.365 0 0 0 0 6.73"} />
        <path fill={"url(#" + id + "-hromec)"} d={"M13.68 12.126 10 18.5A8.498 8.498 0 0 0 17.36 5.75H10l-.001.003a4.245 4.245 0 0 1 3.681 6.372"} />
        <path fill={"url(#" + id + "-hromed)"} d={"M6.32 12.126 2.64 5.752A8.497 8.497 0 0 0 10 18.5l3.68-6.374-.002-.002a4.245 4.245 0 0 1-7.358.002"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-hromeb"} x1={"2.639"} x2={"17.36"} y1={"6.813"} y2={"6.813"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#D93025"} />
          <stop offset={"1"} stopColor={"#EA4335"} />
        </linearGradient>
        <linearGradient id={"" + id + "-hromec"} x1={"8.839"} x2={"16.199"} y1={"18.386"} y2={"5.638"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#FCC934"} />
          <stop offset={"1"} stopColor={"#FBBC04"} />
        </linearGradient>
        <linearGradient id={"" + id + "-hromed"} x1={"10.92"} x2={"3.56"} y1={"17.969"} y2={"5.221"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#1E8E3E"} />
          <stop offset={"1"} stopColor={"#34A853"} />
        </linearGradient>
        <clipPath id={"" + id + "-hromea"}>
          <path fill={"#fff"} d={"M1.5 1.5h17v17h-17z"} />
        </clipPath>
      </defs>
    </svg>
  )
}
