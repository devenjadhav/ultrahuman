import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyNews({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_11464_50536)"}>
        <rect width={"10"} height={"10"} fill={"transparent"} />
        <g clipPath={"url(#" + id + "-clip1_11464_50536)"}>
          <path d={"M5.91665 0.541504V2.43467C5.91665 2.69136 5.91665 2.8197 5.9666 2.91775C6.01054 3.00399 6.08066 3.0741 6.1669 3.11805C6.26494 3.168 6.39329 3.168 6.64998 3.168H8.54314M6.83331 5.45964H3.16665M6.83331 7.29297H3.16665M4.08331 3.6263H3.16665M5.91665 0.417969H3.53331C2.76324 0.417969 2.3782 0.417969 2.08408 0.567835C1.82535 0.699661 1.615 0.910009 1.48318 1.16873C1.33331 1.46286 1.33331 1.8479 1.33331 2.61797V7.38464C1.33331 8.15471 1.33331 8.53974 1.48318 8.83387C1.615 9.0926 1.82535 9.30294 2.08408 9.43477C2.3782 9.58464 2.76324 9.58464 3.53331 9.58464H6.46665C7.23672 9.58464 7.62175 9.58464 7.91588 9.43477C8.17461 9.30294 8.38495 9.0926 8.51678 8.83387C8.66665 8.53974 8.66665 8.15471 8.66665 7.38464V3.16797L5.91665 0.417969Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
        </g>
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_11464_50536"}>
          <rect width={"10"} height={"10"} fill={"transparent"} />
        </clipPath>
        <clipPath id={"" + id + "-clip1_11464_50536"}>
          <rect width={"11"} height={"11"} fill={"transparent"} transform={"translate(-0.5 -0.5)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
