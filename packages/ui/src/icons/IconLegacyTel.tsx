import type { IconProps } from './types'

export function IconLegacyTel({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"}>
        <circle fill={"blue"} cx={"8"} cy={"8"} r={"8"} />
        <g transform={"translate(4 2)"}>
          <rect stroke={"red"} x={".5"} y={".5"} width={"7"} height={"11"} rx={"2"} />
          <path fill={"red"} d={"M1 2h6v1H1zm0 7h6v1H1z"} />
        </g>
      </g>
    </svg>
  )
}
