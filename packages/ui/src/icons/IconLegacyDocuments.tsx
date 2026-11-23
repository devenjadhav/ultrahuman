import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyDocuments({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 10"} fill={"none"} width={size ?? "10"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_11464_50549)"}>
        <rect width={"10"} height={"10"} fill={"transparent"} />
        <g clipPath={"url(#" + id + "-clip1_11464_50549)"}>
          <path d={"M5.91668 4.54297H3.16668M4.08334 6.3763H3.16668M6.83334 2.70964H3.16668M8.66668 4.3138V2.61797C8.66668 1.8479 8.66668 1.46286 8.51681 1.16873C8.38499 0.910009 8.17464 0.699661 7.91591 0.567835C7.62179 0.417969 7.23675 0.417969 6.46668 0.417969H3.53334C2.76327 0.417969 2.37824 0.417969 2.08411 0.567835C1.82538 0.699661 1.61504 0.910009 1.48321 1.16873C1.33334 1.46286 1.33334 1.8479 1.33334 2.61797V7.38464C1.33334 8.15471 1.33334 8.53974 1.48321 8.83387C1.61504 9.0926 1.82538 9.30294 2.08411 9.43477C2.37824 9.58464 2.76327 9.58464 3.53334 9.58464H4.77084M9.58334 9.58464L8.89584 8.89714M9.35418 7.7513C9.35418 8.63726 8.63597 9.35547 7.75001 9.35547C6.86405 9.35547 6.14584 8.63726 6.14584 7.7513C6.14584 6.86534 6.86405 6.14714 7.75001 6.14714C8.63597 6.14714 9.35418 6.86534 9.35418 7.7513Z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
        </g>
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_11464_50549"}>
          <rect width={"10"} height={"10"} fill={"transparent"} />
        </clipPath>
        <clipPath id={"" + id + "-clip1_11464_50549"}>
          <rect width={"11"} height={"11"} fill={"transparent"} transform={"translate(-0.5 -0.5)"} />
        </clipPath>
      </defs>
    </svg>
  )
}
