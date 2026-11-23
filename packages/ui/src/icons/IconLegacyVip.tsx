import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyVip({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_11464_50452)"}>
        <rect width={"10"} height={"10"} fill={"transparent"} />
        <path d={"M5 3V5M5 7H5.005M2.9 9.5H7.1C7.94008 9.5 8.36012 9.5 8.68099 9.33651C8.96323 9.1927 9.1927 8.96323 9.33651 8.68099C9.5 8.36012 9.5 7.94008 9.5 7.1V2.9C9.5 2.05992 9.5 1.63988 9.33651 1.31901C9.1927 1.03677 8.96323 0.8073 8.68099 0.66349C8.36012 0.5 7.94008 0.5 7.1 0.5H2.9C2.05992 0.5 1.63988 0.5 1.31901 0.66349C1.03677 0.8073 0.8073 1.03677 0.66349 1.31901C0.5 1.63988 0.5 2.05992 0.5 2.9V7.1C0.5 7.94008 0.5 8.36012 0.66349 8.68099C0.8073 8.96323 1.03677 9.1927 1.31901 9.33651C1.63988 9.5 2.05992 9.5 2.9 9.5Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_11464_50452"}>
          <rect width={"10"} height={"10"} fill={"transparent"} />
        </clipPath>
      </defs>
    </svg>
  )
}
