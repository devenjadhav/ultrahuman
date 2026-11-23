import type { IconProps } from './types'

export function IconLegacyPopout({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 10"} fill={"currentColor"} width={size ?? "12"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"} stroke={"currentColor"}>
        <path d={"m5.5 4.5h6v5h-6z"} />
        <g strokeLinecap={"square"}>
          <path d={"m1.5.5h8"} />
          <path d={"m9.5 1.5v2"} />
          <path d={"m.5.5v6"} />
          <path d={"m1.5 6.5h3"} />
        </g>
      </g>
    </svg>
  )
}
