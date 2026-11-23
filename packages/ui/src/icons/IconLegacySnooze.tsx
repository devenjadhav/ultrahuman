import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacySnooze({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"794 88 16 16"} fill={"currentColor"} width={size ?? "16px"} height={size ?? "16px"} {...props} aria-hidden="true" focusable="false">
      <defs />
      <g id={"" + id + "-Snooze"} stroke={"none"} strokeWidth={"1"} fill={"none"} fillRule={"evenodd"} transform={"translate(795.000000, 89.000000)"}>
        <circle id={"" + id + "-Oval-10"} stroke={"currentColor"} cx={"7"} cy={"7"} r={"7"} />
        <rect id={"" + id + "-Combined-Shape"} fill={"currentColor"} x={"6"} y={"8"} width={"4"} height={"1"} />
        <rect id={"" + id + "-Rectangle-2"} fill={"currentColor"} x={"6"} y={"3"} width={"1"} height={"5"} />
      </g>
    </svg>
  )
}
