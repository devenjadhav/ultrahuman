import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyRightArrow({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 15 14"} fill={"none"} width={size ?? "15"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <g id={"" + id + "-Arrow (Right)"}>
        <path id={"" + id + "-Vector"} d={"M7.58449 13.3594L14.01 7.00447L7.58449 0.649559M13.551 7.00447L0.700009 7.00447"} stroke={"currentColor"} />
      </g>
    </svg>
  )
}
