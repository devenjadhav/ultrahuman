import { useId } from 'react'
import type { IconProps } from './types'

export function IconAppsGmail({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"url(#" + id + "-gmaila)"} d={"M14.83 4.979h3.67v10.625c0 .64-.519 1.159-1.159 1.159h-1.932a.58.58 0 0 1-.58-.58z"} />
      <path fill={"currentColor"} d={"M5.17 4.979H1.5v10.625c0 .64.519 1.159 1.16 1.159h1.93a.58.58 0 0 0 .58-.58z"} />
      <path fill={"url(#" + id + "-gmailb)"} d={"M4.516 3.67a1.835 1.835 0 1 0-2.362 2.81l7.349 6.177a.77.77 0 0 0 .994 0l7.349-6.177a1.835 1.835 0 0 0-2.362-2.81L10 8.28z"} />
      <defs>
        <linearGradient id={"" + id + "-gmaila"} x1={"16.665"} x2={"16.665"} y1={"4.979"} y2={"16.763"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#60D673"} />
          <stop offset={"0.17"} stopColor={"#42C868"} />
          <stop offset={"0.39"} stopColor={"#0EBC5F"} />
          <stop offset={"0.62"} stopColor={"#00A9BB"} />
          <stop offset={"0.86"} stopColor={"#3C90FF"} />
          <stop offset={"1"} stopColor={"#3186FF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-gmailb"} x1={"1.5"} x2={"18.5"} y1={"5.184"} y2={"5.184"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.08"} stopColor={"#FF63A0"} />
          <stop offset={"0.3"} stopColor={"#FC413D"} />
          <stop offset={"0.5"} stopColor={"#FC413D"} />
          <stop offset={"0.65"} stopColor={"#FC413D"} />
          <stop offset={"0.72"} stopColor={"#FC5C30"} />
          <stop offset={"0.86"} stopColor={"#FEB10C"} />
          <stop offset={"0.91"} stopColor={"#FEC700"} />
          <stop offset={"0.96"} stopColor={"#FFDB0F"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
