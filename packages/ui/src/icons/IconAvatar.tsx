import type { IconProps } from './types'

export function IconAvatar({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 56 56"} fill={"none"} width={size ?? "100%"} height={size ?? "100%"} {...props} aria-hidden="true" focusable="false">
      <circle className={"Avatar-default-image-background"} cx={"28"} cy={"28"} r={"28"} fill={"red"} />
      <g className={"Avatar-default-image-body"}>
        <ellipse cx={"28"} cy={"48.5"} rx={"21.5"} ry={"18.5"} fill={"white"} />
        <circle cx={"28"} cy={"16.5"} r={"8.5"} fill={"white"} />
      </g>
    </svg>
  )
}
