import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyTeam({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_11464_50464)"}>
        <rect width={"10"} height={"10"} fill={"transparent"} />
        <path d={"M9.5 9V8.11111C9.5 7.28274 8.92635 6.58669 8.15 6.38934M6.575 1.12923C7.23466 1.39295 7.7 2.03169 7.7 2.77778C7.7 3.52386 7.23466 4.1626 6.575 4.42633M7.25 9C7.25 8.17166 7.25 7.75749 7.11298 7.43078C6.93029 6.99518 6.57988 6.64909 6.13883 6.46866C5.80804 6.33333 5.38869 6.33333 4.55 6.33333H3.2C2.36131 6.33333 1.94196 6.33333 1.61117 6.46866C1.17012 6.64909 0.819706 6.99518 0.637017 7.43078C0.5 7.75749 0.5 8.17166 0.5 9M5.675 2.77778C5.675 3.75962 4.86911 4.55556 3.875 4.55556C2.88089 4.55556 2.075 3.75962 2.075 2.77778C2.075 1.79594 2.88089 1 3.875 1C4.86911 1 5.675 1.79594 5.675 2.77778Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_11464_50464"}>
          <rect width={"10"} height={"10"} fill={"transparent"} />
        </clipPath>
      </defs>
    </svg>
  )
}
