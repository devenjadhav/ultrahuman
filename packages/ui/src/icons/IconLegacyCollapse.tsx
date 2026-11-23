import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyCollapse({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 8 11"} fill={"currentColor"} width={size ?? "8"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"} fillRule={"evenodd"}>
        <use href={"#" + id + "-collapse-a"} transform={"rotate(180 3.853 2.207)"} />
        <use href={"#" + id + "-collapse-b"} transform={"translate(.293 5.707)"} />
      </g>
      <defs>
        <path id={"" + id + "-collapse-a"} d={"M3.707 1.414l2.647 2.647.353.353.707-.707-.353-.353-3-3L3.707 0l-.353.354-3 3L0 3.707l.707.707.354-.353 2.646-2.647z"} />
        <path id={"" + id + "-collapse-b"} d={"M3.707 1.414l2.647 2.647.353.353.707-.707-.353-.353-3-3L3.707 0l-.353.354-3 3L0 3.707l.707.707.354-.353 2.646-2.647z"} />
      </defs>
    </svg>
  )
}
