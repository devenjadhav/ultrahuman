import { useId } from 'react'
import type { IconProps } from './types'

export function IconLegacyBackArrow({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg viewBox={"0 0 16 15"} fill={"currentColor"} width={size ?? "100%"} height={size ?? "100%"} {...props} aria-hidden="true" focusable="false">
      <defs>
        <polygon id={"" + id + "-back-a"} points={"0 0 16 0 16 16 0 16"} />
      </defs>
      <g fill={"none"} fillRule={"evenodd"}>
        <mask id={"" + id + "-back-b"} fill={"#fff"}>
          <use href={"#" + id + "-back-a"} />
        </mask>
        <g fill={"red"} fillRule={"nonzero"} mask={"url(#" + id + "-back-b)"}>
          <polygon points={"7.561 1.061 7.914 .707 7.207 0 6.854 .354 .354 6.854 0 7.207 .354 7.561 6.854 14.061 7.207 14.414 7.914 13.707 7.561 13.354 1.914 7.707 15.207 7.707 15.207 6.707 1.914 6.707"} transform={"translate(.793 .293)"} />
        </g>
      </g>
    </svg>
  )
}
