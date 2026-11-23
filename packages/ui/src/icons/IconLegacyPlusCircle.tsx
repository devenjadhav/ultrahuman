import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyPlusCircle({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 16 16"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M8 16C12.4183 16 16 12.4183 16 8C16 3.58172 12.4183 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16Z"} fill={"red"} />
      <g clipPath={"url(#" + id + "-plusCircle-a)"}>
        <path d={"M8 2V14M2 8H14"} stroke={"#fff"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-plusCircle-a"}>
          <path fill={"#fff"} transform={"translate(4 4)"} d={"M0 0H8V8H0z"} />
        </clipPath>
      </defs>
    </svg>
  )
}
