import type { IconProps } from './types'

export function IconLegacyGrayStar({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 14 12"} fill={"none"} width={size ?? "14"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path d={"M7 1.02069L8.69323 4.03409L8.8084 4.23906L9.03971 4.2811L12.4864 4.90756L10.0868 7.37097L9.91719 7.54513L9.94941 7.78611L10.4012 11.1657L7.20923 9.69504L7 9.59864L6.79077 9.69504L3.59877 11.1657L4.05059 7.78611L4.08281 7.54513L3.91316 7.37097L1.51358 4.90756L4.96029 4.2811L5.1916 4.23906L5.30677 4.03409L7 1.02069Z"} stroke={"currentColor"} />
    </svg>
  )
}
