import type { IconProps } from './types'

export function IconLegacyAddToTeam({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 13 12"} fill={"none"} width={size ?? "13"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g>
        <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M6.14246 2.40406C6.14246 3.17951 5.51384 3.80813 4.7384 3.80813C3.96296 3.80813 3.33434 3.17951 3.33434 2.40406C3.33434 1.62862 3.96296 1 4.7384 1C5.51384 1 6.14246 1.62862 6.14246 2.40406ZM7.14247 2.40406C7.14247 3.73179 6.06613 4.80813 4.7384 4.80813C3.41067 4.80813 2.33434 3.73179 2.33434 2.40406C2.33434 1.07634 3.41067 0 4.7384 0C6.06613 0 7.14247 1.07634 7.14247 2.40406ZM1.5 9.00048C1.5 7.75784 2.50736 6.75048 3.75001 6.75048H5.75007C6.9927 6.75048 8.00005 7.75781 8.00008 9.00043L8.00012 11H1.5L1.5 9.00048ZM3.75001 5.75048C1.95508 5.75048 0.5 7.20555 0.5 9.00048L0.5 11.5V12H1H8.50014H9.00015L9.00014 11.5L9.00008 9.00041C9.00004 7.20551 7.54497 5.75048 5.75007 5.75048H3.75001Z"} fill={"currentColor"} />
        <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M10.2778 5.55558V7.33336H11.1667V5.55558H12.9444V4.66669H11.1667V2.88892H10.2778V4.66669H8.5V5.55558H10.2778Z"} fill={"currentColor"} />
      </g>
      <defs>
        <linearGradient x1={"-2.5"} y1={"-0.5"} x2={"13"} y2={"9"} gradientUnits={"userSpaceOnUse"}>
          <stop stopColor={"#5CC3FA"} />
          <stop offset={"1"} stopColor={"#A87DE8"} />
        </linearGradient>
      </defs>
    </svg>
  )
}
