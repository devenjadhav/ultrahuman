import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyPipedrive({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-pipedrive-" + id + "-a)"}>
        <path d={"M16 8C16 3.58172 12.4183 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16C12.4183 16 16 12.4183 16 8Z"} fill={"url(#" + id + "-pipedrive-" + id + "-b)"} />
        <path d={"M8.78299 3C7.66035 3 7.00941 3.50467 6.6981 3.84112C6.66036 3.54206 6.46225 3.15888 5.68867 3.15888H4V4.8972H4.68868C4.80188 4.8972 4.83962 4.93458 4.83962 5.04673V13H6.8396V10.028V9.80374C7.15092 10.0841 7.74526 10.4766 8.67922 10.4766C10.632 10.4766 11.9999 8.94393 11.9999 6.73832C12.0094 4.50467 10.7075 3 8.78299 3ZM8.37733 8.74766C7.30187 8.74766 6.8113 7.72897 6.8113 6.7757C6.8113 5.28037 7.63205 4.74766 8.40563 4.74766C9.34902 4.74766 9.99053 5.5514 9.99053 6.75701C9.9811 8.14019 9.16978 8.74766 8.37733 8.74766Z"} fill={"currentColor"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-pipedrive-" + id + "-b"} x1={"0"} y1={"7.2"} x2={"42.792"} y2={"7.2"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#07b555"} />
          <stop offset={"1"} stopColor={"#017736"} />
        </linearGradient>
        <clipPath id={"" + id + "-pipedrive-" + id + "-a"}>
          <rect width={"16"} height={"16"} fill={"currentColor"} />
        </clipPath>
      </defs>
    </svg>
  )
}
