import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsGoogleMeet({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"url(#" + id + "-emeeta)"} d={"M11.433 11.324a1.227 1.227 0 0 1-.018-2.007l5.642-4.051c.812-.583 1.943-.004 1.943.996v7.952c0 .99-1.11 1.57-1.925 1.008z"} />
      <path fill={"url(#" + id + "-emeetb)"} d={"M1 7.45a4.5 4.5 0 0 1 4.5-4.5h6.546c1.13 0 2.045.916 2.045 2.045v10.023c0 1.13-.916 2.046-2.045 2.046h-9A2.045 2.045 0 0 1 1 15.018z"} />
      <mask id={"" + id + "-emeetc"} width={"14"} height={"16"} x={"1"} y={"2"} maskUnits={"userSpaceOnUse"}>
        <path fill={"currentColor"} d={"M1 7.45a4.5 4.5 0 0 1 4.5-4.5h6.546c1.13 0 2.045.916 2.045 2.045v10.023c0 1.13-.916 2.046-2.045 2.046h-9A2.045 2.045 0 0 1 1 15.018z"} />
      </mask>
      <g filter={"url(#" + id + "-emeetd)"} mask={"url(#" + id + "-emeetc)"}>
        <path fill={"url(#" + id + "-emeete)"} d={"M7.74 10.334 18.99 3.87v12.682z"} />
      </g>
      <path fill={"currentColor"} d={"M4.068 15.427a1.432 1.432 0 1 0 0-2.863 1.432 1.432 0 0 0 0 2.863"} />
      <defs>
        <linearGradient id={"" + id + "-emeeta"} x1={"13.354"} x2={"23.418"} y1={"10.87"} y2={"10.87"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#F6A100"} />
          <stop offset={"1"} stopColor={"#FFBE00"} />
        </linearGradient>
        <linearGradient id={"" + id + "-emeete"} x1={"14.113"} x2={"8.21"} y1={"9.528"} y2={"9.515"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.15"} stopColor={"#FFB5E8"} />
          <stop offset={"1"} stopColor={"#FFDBF5"} stopOpacity={"0"} />
        </linearGradient>
        <radialGradient id={"" + id + "-emeetb"} cx={"0"} cy={"0"} r={"1"} gradientTransform={"matrix(-16.3355 0 0 -13.894 16.579 10.007)"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.15"} stopColor={"#FFE921"} />
          <stop offset={"1"} stopColor={"#FEC700"} />
        </radialGradient>
        <filter id={"" + id + "-emeetd"} width={"16.977"} height={"18.409"} x={"4.877"} y={"1.007"} colorInterpolationFilters={"sRGB"} filterUnits={"userSpaceOnUse"}>
          <feFlood floodOpacity={"0"} result={"BackgroundImageFix"} />
          <feBlend in={"SourceGraphic"} in2={"BackgroundImageFix"} result={"shape"} />
          <feGaussianBlur result={"effect1_foregroundBlur_56952_528"} stdDeviation={"1.432"} />
        </filter>
      </defs>
    </svg>
  )
}
