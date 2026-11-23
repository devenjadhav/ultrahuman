import { useId } from 'react'
import type { IconProps } from './types'

export function IconNonOriginMultiselectCheckmarkChecked({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 15 14"} fill={"currentColor"} width={size ?? "15"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <defs>
        <path d={"M8.875 0H1.992C.892 0 0 .897 0 2.006v9.988C0 13.102.897 14 2.006 14h9.988A2.004 2.004 0 0 0 14 12.002V8"} id={"" + id + "-multiselectCheckmarkChecked-a"} />
        <mask id={"" + id + "-multiselectCheckmarkChecked-b"} x={"0"} y={"0"} width={"14"} height={"14"} fill={"#fff"}>
          <use href={"#" + id + "-multiselectCheckmarkChecked-a"} />
        </mask>
      </defs>
      <g fill={"none"} fillRule={"evenodd"} stroke={"#FFF"} strokeWidth={"2"}>
        <use stroke={"red"} mask={"url(#" + id + "-multiselectCheckmarkChecked-b)"} href={"#" + id + "-multiselectCheckmarkChecked-a"} />
        <path stroke={"red"} d={"M4 6.142L6.858 9l6.587-6.587"} />
      </g>
    </svg>
  )
}
