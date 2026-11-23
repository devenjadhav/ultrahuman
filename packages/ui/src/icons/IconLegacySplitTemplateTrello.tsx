import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacySplitTemplateTrello({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 11"} fill={"none"} width={size ?? "10"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_12852_8466)"}>
        <rect width={"10"} height={"10"} transform={"translate(0 0.5)"} fill={"transparent"} />
        <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M8.75554 0.5H1.25079C0.56 0.5 0 1.05965 0 1.75V9.25C0 9.94037 0.56 10.5 1.25079 10.5H8.75554C9.44387 10.4965 10 9.93787 10 9.25V1.75C10 1.06211 9.44387 0.503492 8.75554 0.5ZM2.08333 1.75H3.75C4.21025 1.75 4.58333 2.1231 4.58333 2.58333V8.41667C4.58333 8.87692 4.21025 9.25 3.75 9.25H2.08333C1.6231 9.25 1.25 8.87692 1.25 8.41667V2.58333C1.25 2.1231 1.6231 1.75 2.08333 1.75ZM7.91667 1.75H6.25C5.78975 1.75 5.41667 2.1231 5.41667 2.58333V5.5C5.41667 5.96025 5.78975 6.33333 6.25 6.33333H7.91667C8.37692 6.33333 8.75 5.96025 8.75 5.5V2.58333C8.75 2.1231 8.37692 1.75 7.91667 1.75Z"} fill={"url(#" + id + "-paint0_linear_12852_8466)"} />
      </g>
      <defs>
        <linearGradient id={"" + id + "-paint0_linear_12852_8466"} x1={"5.00317"} y1={"10.5"} x2={"5.00317"} y2={"0.5"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#0052CC"} />
          <stop offset={"0.51698"} stopColor={"#217EF8"} />
          <stop offset={"1"} stopColor={"#2684FF"} />
        </linearGradient>
        <clipPath id={"" + id + "-clip0_12852_8466"}>
          <rect width={"10"} height={"10"} fill={"transparent"} transform={"translate(0 0.5)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
