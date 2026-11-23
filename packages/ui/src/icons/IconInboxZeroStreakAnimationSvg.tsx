import { useId } from 'react'
import type { IconProps } from './types'

export function IconInboxZeroStreakAnimationSvg({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={"" + id + "-clipWindow"}>
          <rect width={"100vw"} height={"360px"} y={"125"} />
        </clipPath>
      </defs>
      <g clipPath={"url(#" + id + "-clipWindow)"} />
    </svg>
  )
}
