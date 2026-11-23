import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyNotifications({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_11464_50535)"}>
        <rect width={"10"} height={"10"} fill={"transparent"} />
        <path d={"M4.5 1H2.9C2.05992 1 1.63988 1 1.31901 1.16349C1.03677 1.3073 0.8073 1.53677 0.66349 1.81901C0.5 2.13988 0.5 2.55992 0.5 3.4V7.1C0.5 7.94008 0.5 8.36012 0.66349 8.68099C0.8073 8.96323 1.03677 9.1927 1.31901 9.33651C1.63988 9.5 2.05992 9.5 2.9 9.5H6.6C7.44008 9.5 7.86012 9.5 8.18099 9.33651C8.46323 9.1927 8.6927 8.96323 8.83651 8.68099C9 8.36012 9 7.94008 9 7.1V5.5M9.06066 0.93934C9.64645 1.52513 9.64645 2.47487 9.06066 3.06066C8.47487 3.64645 7.52513 3.64645 6.93934 3.06066C6.35355 2.47487 6.35355 1.52513 6.93934 0.93934C7.52513 0.353553 8.47487 0.353553 9.06066 0.93934Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_11464_50535"}>
          <rect width={"10"} height={"10"} fill={"transparent"} />
        </clipPath>
      </defs>
    </svg>
  )
}
