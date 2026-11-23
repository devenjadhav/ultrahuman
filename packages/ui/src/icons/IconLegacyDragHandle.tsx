import type { IconProps } from './types'

export function IconLegacyDragHandle({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 10"} fill={"currentColor"} width={size ?? "12"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g fill={"currentColor"} fillRule={"evenodd"}>
        <rect width={"12"} height={"2"} />
        <rect width={"12"} height={"2"} y={"4"} />
        <rect width={"12"} height={"2"} y={"8"} />
      </g>
    </svg>
  )
}
