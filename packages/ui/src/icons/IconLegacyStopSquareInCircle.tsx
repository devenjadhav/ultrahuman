import type { IconProps } from './types'

export function IconLegacyStopSquareInCircle({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M8 16C12.4183 16 16 12.4183 16 8C16 3.58172 12.4183 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16Z"} fill={"red"} />
      <rect x={"5"} y={"5"} width={"6"} height={"6"} rx={"0.5"} fill={"blue"} />
    </svg>
  )
}
