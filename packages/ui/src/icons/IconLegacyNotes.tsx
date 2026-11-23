import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyNotes({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_11464_50540)"}>
        <rect width={"10"} height={"10"} fill={"white"} />
        <g clipPath={"url(#" + id + "-clip1_11464_50540)"}>
          <path d={"M5.91668 4.54297H3.16668M4.08334 6.3763H3.16668M6.83334 2.70964H3.16668M8.66668 2.61797V7.38463C8.66668 8.15471 8.66668 8.53974 8.51681 8.83387C8.38498 9.09259 8.17464 9.30294 7.91591 9.43477C7.62179 9.58464 7.23675 9.58464 6.46668 9.58464H3.53334C2.76327 9.58464 2.37824 9.58464 2.08411 9.43477C1.82538 9.30294 1.61504 9.09259 1.48321 8.83387C1.33334 8.53974 1.33334 8.15471 1.33334 7.38463V2.61797C1.33334 1.8479 1.33334 1.46286 1.48321 1.16873C1.61504 0.910009 1.82538 0.699661 2.08411 0.567835C2.37824 0.417969 2.76327 0.417969 3.53334 0.417969H6.46668C7.23675 0.417969 7.62179 0.417969 7.91591 0.567835C8.17464 0.699661 8.38498 0.910009 8.51681 1.16873C8.66668 1.46286 8.66668 1.8479 8.66668 2.61797Z"} stroke={"red"} strokeLinecap={"round"} strokeLinejoin={"round"} />
        </g>
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_11464_50540"}>
          <rect width={"10"} height={"10"} fill={"transparent"} />
        </clipPath>
        <clipPath id={"" + id + "-clip1_11464_50540"}>
          <rect width={"11"} height={"11"} fill={"transparent"} transform={"translate(-0.5 -0.5)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
