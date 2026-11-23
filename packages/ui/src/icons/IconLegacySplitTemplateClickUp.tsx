import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacySplitTemplateClickUp({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 11"} fill={"none"} width={size ?? "10"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_12852_8514)"}>
        <path d={"M0.864349 8.18849L2.40048 7.01172C3.21661 8.07688 4.0837 8.56785 5.04887 8.56785C6.00887 8.56785 6.85145 8.08269 7.6308 7.02591L9.18886 8.1743C8.06435 9.69817 6.66693 10.5033 5.04887 10.5033C3.43596 10.5033 2.02499 9.70333 0.864349 8.18849Z"} fill={"url(#" + id + "-paint0_linear_12852_8514)"} />
        <path d={"M5.04387 3.07172L2.30968 5.42785L1.04581 3.96204L5.04968 0.511719L9.02194 3.96462L7.75226 5.42527L5.04387 3.07172Z"} fill={"url(#" + id + "-paint1_linear_12852_8514)"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-paint0_linear_12852_8514"} x1={"0.864349"} y1={"244.476"} x2={"9.18886"} y2={"244.476"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#8930FD"} />
          <stop offset={"1"} stopColor={"#49CCF9"} />
        </linearGradient>
        <linearGradient id={"" + id + "-paint1_linear_12852_8514"} x1={"1.04581"} y1={"334.858"} x2={"9.02194"} y2={"334.858"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#FF02F0"} />
          <stop offset={"1"} stopColor={"#FFC800"} />
        </linearGradient>
        <clipPath id={"" + id + "-clip0_12852_8514"}>
          <rect width={"8.3871"} height={"10"} fill={"transparent"} transform={"translate(0.838715 0.5)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
