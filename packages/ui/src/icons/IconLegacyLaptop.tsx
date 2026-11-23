import type { IconProps } from './types'

export function IconLegacyLaptop({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 11"} fill={"currentColor"} width={size ?? "16"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <path d={"M13.5 8.5h-11V.998C2.5.726 2.728.5 3.002.5h9.996a.5.5 0 0 1 .502.498V8.5zm-13 1h15v.5c0 .278-.222.5-.5.5H1a.498.498 0 0 1-.5-.5v-.5z"} fill={"none"} fillRule={"evenodd"} stroke={"currentColor"} />
    </svg>
  )
}
