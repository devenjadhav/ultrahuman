import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyDiscard({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 11 12"} fill={"currentColor"} width={size ?? "11"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"}>
        <use href={"#" + id + "-discard-a"} />
        <use href={"#" + id + "-discard-b"} />
        <use href={"#" + id + "-discard-c"} />
        <use href={"#" + id + "-discard-d"} />
      </g>
      <defs>
        <path id={"" + id + "-discard-a"} d={"M4 4H3v6h1V4z"} />
        <path id={"" + id + "-discard-b"} d={"M6 4H5v6h1V4z"} />
        <path id={"" + id + "-discard-c"} d={"M8 4H7v6h1V4z"} />
        <path id={"" + id + "-discard-d"} fillRule={"evenodd"} d={"M1 12h9V3h1V2H8V0H3v2H0v1h1v9zm8-1H2V3h7v8zM4 1v1h3V1H4z"} />
      </defs>
    </svg>
  )
}
