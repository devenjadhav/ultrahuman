import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginDiamondEmoji({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 14 14"} fill={"none"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_4719_2260)"}>
        <path opacity={"0.9"} d={"M2.33333 2.04166L4.66667 1.16666H9.33333L11.6667 2.04166L14 5.25L7 12.8333L0 5.25L2.33333 2.04166Z"} fill={"currentColor"} />
        <path d={"M0 5.25004L3.5 6.4167L7 12.8334L0 5.25004Z"} fill={"url(#" + id + "-paint0_linear_4719_2260)"} />
        <path d={"M14 5.25004L10.5 6.4167L7 12.8334L14 5.25004Z"} fill={"url(#" + id + "-paint1_linear_4719_2260)"} />
        <path d={"M0 5.25004L2.33333 2.0417L4.66667 2.9167L3.5 6.4167L0 5.25004Z"} fill={"url(#" + id + "-paint2_linear_4719_2260)"} />
        <path d={"M14 5.25004L11.6667 2.0417L9.33333 2.9167L10.5 6.4167L14 5.25004Z"} fill={"url(#" + id + "-paint3_linear_4719_2260)"} />
        <path d={"M10.5 6.4167H3.5L7 12.8334L10.5 6.4167Z"} fill={"url(#" + id + "-paint4_linear_4719_2260)"} />
        <path d={"M10.5 6.4167H3.5L4.66667 2.9167H9.33333L10.5 6.4167Z"} fill={"url(#" + id + "-paint5_linear_4719_2260)"} />
        <path d={"M2.33317 2.0417L4.6665 2.9167H9.33317L11.6665 2.0417L9.33317 1.1667H4.6665L2.33317 2.0417Z"} fill={"url(#" + id + "-paint6_linear_4719_2260)"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-paint0_linear_4719_2260"} x1={"4.07555e-08"} y1={"5.16193"} x2={"7.1385"} y2={"12.9989"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#87CFFF"} />
          <stop offset={"1"} stopColor={"#956ED4"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint1_linear_4719_2260"} x1={"9.54545"} y1={"7.75452"} x2={"11.8116"} y2={"9.87517"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#C0E7FC"} />
          <stop offset={"1"} stopColor={"#9B77D6"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint2_linear_4719_2260"} x1={"1.90909"} y1={"1.49078"} x2={"4.53615"} y2={"7.93901"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#A8DCFF"} />
          <stop offset={"1"} stopColor={"#EF5DB4"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint3_linear_4719_2260"} x1={"9.33333"} y1={"2.62504"} x2={"13.7401"} y2={"5.95058"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#9BDFFF"} />
          <stop offset={"1"} stopColor={"#FFC8FE"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint4_linear_4719_2260"} x1={"5.25"} y1={"5.55948"} x2={"9.97767"} y2={"11.6356"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#DBF1FF"} />
          <stop offset={"1"} stopColor={"#F195F0"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint5_linear_4719_2260"} x1={"10.5"} y1={"6.45737"} x2={"8.13559"} y2={"0.833257"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#8BA8FF"} />
          <stop offset={"1"} stopColor={"#EBDFFF"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint6_linear_4719_2260"} x1={"2.33317"} y1={"1.92119"} x2={"11.7726"} y2={"1.92119"} gradientUnits={"userSpaceOnUse"}>
          <stop offset={"0.0001"} stopColor={"#66C9FF"} />
          <stop offset={"1"} stopColor={"#956ED4"} />
        </linearGradient>
        <clipPath id={"" + id + "-clip0_4719_2260"}>
          <rect width={"14"} height={"14"} fill={"currentColor"} />
        </clipPath>
      </defs>
    </svg>
  )
}
