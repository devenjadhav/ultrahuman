import type { IconProps } from './types'

export function IconLegacyDescription({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 10 9"} width={size ?? "10"} height={size ?? "9"} {...props} aria-hidden="true" focusable="false">
      <path stroke={"currentColor"} strokeLinecap={"round"} d={"M.5.5h9M.5 4.5h6M.5 8.5h9"} />
    </svg>
  )
}
