import type { IconProps } from './types'

export function IconAppsMicrosoft({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#F35325"} d={"M2 2h7.62v7.62H2z"} />
      <path fill={"#05A6F0"} d={"M2 10.38h7.62V18H2z"} />
      <path fill={"#81BC06"} d={"M10.38 2H18v7.62h-7.62z"} />
      <path fill={"#FFBA08"} d={"M10.38 10.38H18V18h-7.62z"} />
    </svg>
  )
}
