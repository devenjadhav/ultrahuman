import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyPitches({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_12857_7676)"}>
        <path d={"M3.95834 9.66536H6.04167M4.16667 4.66536H5.83334M5 4.66536L5 7.16536M6.25 6.88468C7.2354 6.41658 7.91667 5.4122 7.91667 4.2487C7.91667 2.63787 6.61083 1.33203 5 1.33203C3.38917 1.33203 2.08334 2.63787 2.08334 4.2487C2.08334 5.4122 2.76461 6.41658 3.75 6.88468V7.16536C3.75 7.55365 3.75 7.74779 3.81344 7.90093C3.89801 8.10512 4.06024 8.26735 4.26443 8.35193C4.41758 8.41536 4.61172 8.41536 5 8.41536C5.38829 8.41536 5.58243 8.41536 5.73557 8.35193C5.93976 8.26735 6.10199 8.10512 6.18657 7.90093C6.25 7.74779 6.25 7.55365 6.25 7.16536V6.88468Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_12857_7676"}>
          <rect width={"10"} height={"10"} fill={"transparent"} transform={"translate(0 0.5)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
