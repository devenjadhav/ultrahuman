import type { IconProps } from './types'

export function IconLegacyPopin({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 10"} fill={"currentColor"} width={size ?? "12"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"} stroke={"currentColor"}>
        <path d={"m.5.5h9v6h-9z"} />
        <g strokeLinecap={"square"}>
          <path d={"m10.5 4.5h1"} />
          <path d={"m11.5 5.5v3"} />
          <path d={"m11.5 9.5h-5"} />
          <path d={"m5.5 9.5v-2"} />
        </g>
      </g>
    </svg>
  )
}
