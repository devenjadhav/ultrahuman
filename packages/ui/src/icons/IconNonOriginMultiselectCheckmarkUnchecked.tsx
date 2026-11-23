import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginMultiselectCheckmarkUnchecked({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 72 15 14"} fill={"currentColor"} width={size ?? "15"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <defs>
        <path d={"M8.875 72H1.992C.892 72 0 72.897 0 74.006v9.988C0 85.102.897 86 2.006 86h9.988A2.004 2.004 0 0 0 14 84.002V80"} id={"" + id + "-multiselectCheckmarkUnchecked-a"} />
        <mask id={"" + id + "-multiselectCheckmarkUnchecked-b"} x={"0"} y={"0"} width={"14"} height={"14"} fill={"#fff"}>
          <use href={"#" + id + "-multiselectCheckmarkUnchecked-a"} />
        </mask>
      </defs>
      <use stroke={"red"} mask={"url(#" + id + "-multiselectCheckmarkUnchecked-b)"} strokeWidth={"2"} fill={"none"} href={"#" + id + "-multiselectCheckmarkUnchecked-a"} />
    </svg>
  )
}
