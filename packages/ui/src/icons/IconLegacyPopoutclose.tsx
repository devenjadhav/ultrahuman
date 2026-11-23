import type { IconProps } from './types'

export function IconLegacyPopoutclose({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 12"} fill={"currentColor"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"} stroke={"currentColor"} strokeLinecap={"square"}>
        <path d={"M1.25 1.25l9.5 9.5M5.75 6.25l-4.5 4.5M10.75 1.25l-4.5 4.5"} />
      </g>
    </svg>
  )
}
