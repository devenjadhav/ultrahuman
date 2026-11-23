import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyLeftChevron({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 6 10"} fill={"currentColor"} width={size ?? "6px"} height={size ?? "10px"} {...props} aria-hidden="true" focusable="false">
      <g id={"" + id + "-7.-Calendaring"} stroke={"none"} strokeWidth={"1"} fill={"none"} fillRule={"evenodd"}>
        <g id={"" + id + "-ICS-Rendering-Copy-7"} transform={"translate(-1005, -38)"} fill={"transparent"}>
          <g id={"" + id + "-Calendar-Integration"} transform={"translate(888, 30)"}>
            <polyline id={"" + id + "-Rectangle-3"} fill={"none"} stroke={"currentColor"} transform={"translate(122, 13) rotate(-45) translate(-122, -13) "} points={"119 16 119 10 119 10 125 10"} />
          </g>
        </g>
      </g>
    </svg>
  )
}
