import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyRightChevron({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 6 10"} fill={"currentColor"} width={size ?? "6px"} height={size ?? "10px"} {...props} aria-hidden="true" focusable="false">
      <g id={"" + id + "-7.-Calendaring"} stroke={"none"} strokeWidth={"1"} fill={"none"} fillRule={"evenodd"}>
        <g id={"" + id + "-ICS-Rendering-Copy-7"} transform={"translate(-1026, -38)"} fill={"transparent"}>
          <g id={"" + id + "-Calendar-Integration"} transform={"translate(888, 30)"}>
            <polyline id={"" + id + "-Rectangle-3-Copy"} fill={"none"} stroke={"currentColor"} transform={"translate(139, 13) rotate(-225) translate(-139, -13) "} points={"136 16 136 10 142 10"} />
          </g>
        </g>
      </g>
    </svg>
  )
}
