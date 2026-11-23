import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyExpand({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 10 12"} fill={"currentColor"} width={size ?? "10"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"} fillRule={"evenodd"}>
        <use href={"#" + id + "-expand-a"} transform={"translate(.793 6.793)"} />
        <use href={"#" + id + "-expand-a"} transform={"rotate(180 4.604 2.603)"} />
      </g>
      <defs>
        <path id={"" + id + "-expand-a"} d={"M1.06.354L.708 0 0 .707l.354.354 3.5 3.5.353.353.354-.353 3.5-3.5.353-.354L7.707 0l-.353.354L4.207 3.5 1.061.354z"} />
      </defs>
    </svg>
  )
}
