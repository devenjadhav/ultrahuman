import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyHeaderSearch204703({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 14 14"} fill={"none"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_3022_535064)"}>
        <path d={"M5.25 0C8.1495 0 10.5 2.35051 10.5 5.25C10.5 6.5197 10.049 7.68392 9.29883 8.5918L13.916 13.209L13.9805 13.2871C14.1084 13.4811 14.0866 13.7452 13.916 13.916C13.7451 14.0868 13.4811 14.1078 13.2871 13.9795L13.209 13.916L8.5918 9.29883C7.68392 10.049 6.5197 10.5 5.25 10.5C2.35051 10.5 0 8.1495 0 5.25C0 2.35051 2.35051 0 5.25 0ZM5.25 1C2.90279 1 1 2.90279 1 5.25C1 7.59721 2.90279 9.5 5.25 9.5C7.59721 9.5 9.5 7.59721 9.5 5.25C9.5 2.90279 7.59721 1 5.25 1Z"} fill={"red"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_3022_535064"}>
          <rect width={"14"} height={"14"} fill={"white"} />
        </clipPath>
      </defs>
    </svg>
  )
}
