import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyFacebook({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <defs>
        <circle id={"" + id + "-facebook-a"} cx={"8"} cy={"8"} r={"8"} />
      </defs>
      <g fill={"none"} fillRule={"evenodd"}>
        <use fill={"blue"} href={"#" + id + "-facebook-a"} />
        <g transform={"scale(1.25, 1.25) translate(-2 -1)"}>
          <path d={"M10.266 13.968V9.344h1.552l.233-1.802h-1.785v-1.15c0-.523.145-.878.893-.878h.954V3.901a12.756 12.756 0 0 0-1.39-.071c-1.376 0-2.318.84-2.318 2.382v1.329H6.85v1.802h1.556v4.624h1.861z"} fill={"red"} />
        </g>
      </g>
    </svg>
  )
}
