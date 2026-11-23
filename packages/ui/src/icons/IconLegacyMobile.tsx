import type { IconProps } from './types'

export function IconLegacyMobile({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 15"} fill={"currentColor"} width={size ?? "10"} height={size ?? "15"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"} stroke={"currentColor"}>
        <rect width={"9"} height={"14"} x={".5"} y={".5"} rx={"2"} />
        <path d={"M9.5 2.5h-9v-1a1 1 0 0 1 .997-1h7.006c.553 0 .997.444.997 1v1zm-9 10h9v1a1 1 0 0 1-.997 1H1.497a.995.995 0 0 1-.997-1v-1z"} />
      </g>
    </svg>
  )
}
