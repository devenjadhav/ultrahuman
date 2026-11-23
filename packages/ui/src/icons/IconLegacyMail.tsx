import type { IconProps } from './types'

export function IconLegacyMail({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"}>
        <circle fill={"blue"} cx={"8"} cy={"8"} r={"8"} />
        <path fill={"red"} d={"M3 4h10v8H3z"} />
        <path d={"M13 4L8 8 3 4h10z"} fill={"blue"} />
        <path d={"M13 4L8 6 3 4h10z"} fill={"red"} />
      </g>
    </svg>
  )
}
