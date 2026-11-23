import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyUpCaret({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 14 8"} fill={"currentColor"} width={size ?? "14"} height={size ?? "8"} {...props} aria-hidden="true" focusable="false">
      <use href={"#" + id + "-upCaret-a"} transform={"rotate(90 6.707 7)"} />
      <defs>
        <path fill={"currentColor"} id={"" + id + "-upCaret-a"} d={"M7.06 1.06l.354-.353L6.707 0l-.353.354-6 6L0 6.707l.354.354 6 6 .353.353.707-.707-.353-.353-5.647-5.647 5.647-5.646z"} />
      </defs>
    </svg>
  )
}
