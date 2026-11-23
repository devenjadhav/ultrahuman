import type { IconProps } from './types'

export function IconLegacyDownload({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 13 13"} fill={"currentColor"} width={size ?? "13"} height={size ?? "13"} {...props} aria-hidden="true" focusable="false">
      <g fill={"none"} fillRule={"evenodd"}>
        <path fill={"currentColor"} d={"M0 12h13v1H0zM6 0h1v9H6z"} />
        <path d={"M2 5l4.5 4L11 5"} stroke={"currentColor"} />
      </g>
    </svg>
  )
}
