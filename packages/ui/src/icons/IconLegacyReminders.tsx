import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyReminders({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 11 11"} fill={"none"} width={size ?? "11"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-clip0_18134_12457)"}>
        <path d={"M5.5 0.1875C8.43401 0.1875 10.8125 2.56599 10.8125 5.5C10.8125 8.43401 8.43401 10.8125 5.5 10.8125C2.56599 10.8125 0.1875 8.43401 0.1875 5.5C0.1875 2.56599 2.56599 0.1875 5.5 0.1875ZM5.5 1.1875C3.11827 1.1875 1.1875 3.11827 1.1875 5.5C1.1875 7.88173 3.11827 9.8125 5.5 9.8125C7.88173 9.8125 9.8125 7.88173 9.8125 5.5C9.8125 3.11827 7.88173 1.1875 5.5 1.1875ZM5.65625 6.03125H7.5625V7.03125H4.65625V2.75H5.65625V6.03125Z"} fill={"red"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-clip0_18134_12457"}>
          <rect width={"11"} height={"11"} fill={"white"} />
        </clipPath>
      </defs>
    </svg>
  )
}
